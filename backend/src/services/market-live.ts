import WebSocket from 'ws';
import { z } from 'zod';
import { db } from '../db/client.js';
import { config } from '../config.js';
import { logger } from '../logger.js';
import { marketObservation } from './market-candles.js';
import { publishPriceTick, trimStream } from './stream.js';
import { withCircuit, circuitStatus } from '../lib/circuit.js';
import { licensedMarketMode } from './market-policy.js';
import { evaluateFeature } from './flags/index.js';
const tradeMessage = z.object({
  type: z.literal('trade'),
  data: z
    .array(
      z.object({
        s: z.string(),
        p: z.number().positive(),
        t: z.number().positive(),
        v: z.number().nonnegative().optional(),
      }),
    )
    .max(500),
});
type Instrument = { symbol: string; currency: string; exchange: string; kind: string };
export class LiveMarketService {
  private socket: WebSocket | undefined;
  private stopped = false;
  private started = false;
  private reconnect: ReturnType<typeof setTimeout> | undefined;
  private poller: ReturnType<typeof setInterval> | undefined;
  private heartbeat: ReturnType<typeof setInterval> | undefined;
  private flagTimer: ReturnType<typeof setInterval> | undefined;
  private socketAllowed = false;
  private backoff = 1000;
  private alive = true;
  private polling = false;
  private subscribed = new Set<string>();
  private symbols = new Map<string, Instrument>();
  private traded = new Map<string, number>();
  constructor(
    private readonly factory: () => WebSocket = () =>
      new WebSocket(`wss://ws.finnhub.io?token=${encodeURIComponent(config.FINNHUB_KEY)}`, {
        handshakeTimeout: 8000,
        maxPayload: 1000000,
      }),
  ) {}
  async addSymbols(symbols: string[]) {
    for (const row of await db.instrument.findMany({
      where: { symbol: { in: symbols }, active: true },
    }))
      this.symbols.set(row.symbol, row);
    this.subscribe();
  }
  private subscribe() {
    if (this.socket?.readyState !== WebSocket.OPEN) return;
    for (const row of this.symbols.values()) {
      if (this.subscribed.size >= config.FINNHUB_WS_MAX_SYMBOLS) break;
      if (
        !this.subscribed.has(row.symbol) &&
        ['NASDAQ', 'NYSE'].includes(row.exchange) &&
        ['stock', 'etf'].includes(row.kind)
      ) {
        this.socket.send(JSON.stringify({ type: 'subscribe', symbol: row.symbol }));
        this.subscribed.add(row.symbol);
      }
    }
  }
  private connect() {
    if (
      this.stopped ||
      !this.socketAllowed ||
      licensedMarketMode() ||
      !config.FINNHUB_KEY ||
      !config.FINNHUB_WS_ENABLED
    )
      return;
    if (
      this.socket &&
      (this.socket.readyState === WebSocket.CONNECTING || this.socket.readyState === WebSocket.OPEN)
    )
      return;
    const circuit = circuitStatus().find((s) => s.provider === 'ws.finnhub.io');
    if (circuit?.retryAt && Date.parse(circuit.retryAt) > Date.now()) {
      this.reconnect = setTimeout(
        () => this.connect(),
        Math.max(1000, Date.parse(circuit.retryAt) - Date.now()),
      );
      this.reconnect.unref();
      return;
    }
    const socket = this.factory();
    this.socket = socket;
    this.alive = true;
    socket.on('open', () => {
      void withCircuit('https://ws.finnhub.io', async () => true).catch(() => undefined);
      this.subscribe();
    });
    socket.on('pong', () => {
      this.alive = true;
    });
    socket.on('message', (raw) => {
      if (!this.socketAllowed || socket !== this.socket) return;
      const bytes = Array.isArray(raw)
        ? Buffer.concat(raw)
        : Buffer.isBuffer(raw)
          ? raw
          : Buffer.from(raw);
      if (bytes.length > 1_000_000) return;
      let payload: unknown;
      try {
        payload = JSON.parse(bytes.toString()) as unknown;
      } catch {
        return;
      }
      const parsed = tradeMessage.safeParse(payload);
      if (!parsed.success) return;
      for (const trade of parsed.data.data) {
        const instrument = this.symbols.get(trade.s);
        if (
          !instrument ||
          !this.subscribed.has(trade.s) ||
          trade.t > Date.now() + 60000 ||
          trade.t > 8.64e15
        )
          continue;
        this.backoff = 1000;
        this.traded.set(trade.s, Date.now());
        void publishPriceTick({
          symbol: trade.s,
          price: trade.p,
          currency: instrument.currency,
          time: new Date(trade.t).toISOString(),
          live: true,
          provider: 'finnhub',
          updatedAt: new Date().toISOString(),
          stale: false,
        }).catch(() =>
          logger.warn({ symbol: trade.s, provider: 'finnhub' }, 'Trade could not be persisted'),
        );
      }
    });
    socket.on('error', () => {
      if (!this.socketAllowed || this.stopped) {
        socket.terminate();
        return;
      }
      void withCircuit('https://ws.finnhub.io', async () => {
        throw new Error('WEBSOCKET_UNAVAILABLE');
      }).catch(() => undefined);
      logger.warn({ provider: 'finnhub' }, 'Trade connection unavailable; polling remains enabled');
      socket.terminate();
    });
    socket.on('close', () => {
      this.subscribed.clear();
      if (this.stopped) return;
      this.reconnect = setTimeout(() => this.connect(), this.backoff);
      this.reconnect.unref();
      this.backoff = Math.min(60000, this.backoff * 2);
    });
  }
  async poll() {
    if (this.polling || this.stopped || !this.started) return;
    if (!(await evaluateFeature('data.markets', {})).decision.enabled) return;
    this.polling = true;
    try {
      const rows = [...this.symbols.values()].filter(
        (row) =>
          !this.subscribed.has(row.symbol) ||
          Date.now() - (this.traded.get(row.symbol) ?? 0) > config.STREAM_POLL_SECONDS * 2000,
      );
      for (let offset = 0; offset < rows.length && !this.stopped; offset += 4)
        await Promise.all(
          rows.slice(offset, offset + 4).map(async (row) => {
            try {
              await publishPriceTick(await marketObservation(row.symbol));
            } catch {
              logger.warn({ symbol: row.symbol, provider: 'poll' }, 'No fresh market observation');
            }
          }),
        );
    } finally {
      this.polling = false;
    }
  }
  async start(options: { poll?: boolean } = {}) {
    if (this.started) return;
    this.stopped = false;
    this.started = true;
    const instruments = await db.instrument.findMany({
      where: { active: true, kind: 'stock', exchange: { in: ['NASDAQ', 'NYSE'] } },
      take: config.FINNHUB_WS_MAX_SYMBOLS,
    });
    await this.addSymbols(instruments.map((row) => row.symbol));
    await this.refreshFeatureRules();
    this.flagTimer = setInterval(() => {
      void this.refreshFeatureRules().catch(() => this.socket?.terminate());
    }, 5000);
    this.flagTimer.unref();
    if (options.poll !== false) {
      this.poller = setInterval(() => {
        void this.poll();
        void trimStream().catch(() =>
          logger.warn({ operation: 'stream-retention' }, 'Stream cleanup unavailable'),
        );
      }, config.STREAM_POLL_SECONDS * 1000);
      this.poller.unref();
      void this.poll();
    }
    this.heartbeat = setInterval(() => {
      if (this.socket?.readyState === WebSocket.OPEN) {
        if (!this.alive) this.socket.terminate();
        else {
          this.alive = false;
          this.socket.ping();
        }
      }
    }, 25000);
    this.heartbeat.unref();
  }
  stop() {
    this.stopped = true;
    this.started = false;
    if (this.reconnect) clearTimeout(this.reconnect);
    if (this.poller) clearInterval(this.poller);
    if (this.heartbeat) clearInterval(this.heartbeat);
    if (this.flagTimer) clearInterval(this.flagTimer);
    this.socketAllowed = false;
    this.socket?.terminate();
    this.subscribed.clear();
  }
  private async refreshFeatureRules() {
    if (this.stopped || !this.started) return;
    const decisions = await Promise.all(
      ['data.markets', 'integration.finnhub'].map((key) => evaluateFeature(key, {})),
    );
    this.socketAllowed = decisions.every((row) => row.decision.enabled);
    if (!this.socketAllowed) {
      if (this.reconnect) clearTimeout(this.reconnect);
      this.socket?.terminate();
    } else this.connect();
  }
}
export const liveMarkets = new LiveMarketService();
