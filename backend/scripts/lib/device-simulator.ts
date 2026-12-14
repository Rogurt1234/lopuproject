import { randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { z } from 'zod';
import '../../src/api/schemas.js';
import {
  deviceFeedSchema,
  deviceHealthSchema,
} from '../../src/api/device-types.js';
import { SimulatorHttp, SimulatorHttpError } from './simulator-http.js';
import {
  SimulatorState,
  simulatorCredentialSchema,
  type SimulatorCredential,
} from './simulator-state.js';
import type { SimulatorOptions } from './simulator-options.js';
const statusSchema = z.object({
  device: z.object({ id: z.string(), paired: z.boolean() }),
  generation: z.number().int(),
});
const heartbeatSchema = z.object({ paired: z.boolean(), generation: z.number().int() });
const pairingSchema = z.object({
  code: z.string(),
  qrUrl: z.url(),
  expiresAt: z.iso.datetime({ offset: true }),
});
type Dependencies = {
  root: string;
  origin: string;
  signal: AbortSignal;
  nodeEnv: string;
  log: (message: string) => void;
};
export async function runDeviceSimulator(options: SimulatorOptions, dependencies: Dependencies) {
  if (dependencies.nodeEnv === 'production')
    throw new Error('Device simulation refuses production execution.');
  const { signal, log } = dependencies;
  const http = new SimulatorHttp(options.base, dependencies.origin, signal);
  const summary = {
    cycles: 0,
    devices: options.count,
    heartbeats: 0,
    feeds: 0,
    skipped: 0,
    errors: 0,
  };
  const started = performance.now();
  try {
    const state = await SimulatorState.open(dependencies.root, options);
    for (let index = 0; index < options.count; index++) {
      signal.throwIfAborted();
      if (!state.devices[index]) {
        const registered = await http.call(
          '/api/v1/devices/register',
          simulatorCredentialSchema,
          'POST',
          {
            hardwareSerial: 'dev-simulator-' + randomUUID(),
            appVersion: 'hommik-simulator/30',
            screenSize: {
              widthPx: index % 2 ? 1280 : 720,
              heightPx: index % 2 ? 720 : 1280,
              diagonalInch: null,
            },
          },
        );
        state.devices.push(registered);
        await state.save();
      }
      const credential = state.devices[index]!;
      const status = await http.call(
        `/api/v1/devices/${credential.deviceId}/status`,
        statusSchema,
        'GET',
        undefined,
        credential.deviceToken,
      );
      if (status.device.id !== credential.deviceId)
        throw new Error('Simulator status device mismatch.');
      if (!status.device.paired) {
        const pairing = await http.call(
          '/api/v1/devices/pairing-code',
          pairingSchema,
          'POST',
          {},
          credential.deviceToken,
        );
          log(
            `Device ${credential.deviceId}: pair ${pairing.code} at ${pairing.qrUrl} (expires ${pairing.expiresAt}).`,
          );
      }
    }
    do {
      signal.throwIfAborted();
      const selected = state.devices.slice(0, options.count);
      let next = 0;
      await Promise.all(
        Array.from({ length: Math.min(4, selected.length) }, async () => {
          for (;;) {
            const credential = selected[next++];
            if (!credential || signal.aborted) return;
            try {
              await cycle(credential);
            } catch (error) {
              if (signal.aborted) return;
              summary.errors++;
              log(
                `Device ${credential.deviceId}: ${error instanceof SimulatorHttpError ? error.message : 'Invalid or unavailable simulator response.'}`,
              );
            }
          }
        }),
      );
      summary.cycles++;
      log(
        `Cycle ${summary.cycles}: ${summary.heartbeats} heartbeats, ${summary.feeds} feeds, ${summary.skipped} skipped, ${summary.errors} errors (cumulative).`,
      );
      if (!options.once) await delay(options.interval * 1000, undefined, { signal });
    } while (!options.once);
    async function cycle(credential: SimulatorCredential) {
      const path = '/api/v1/devices/' + credential.deviceId;
      const heartbeat = deviceHealthSchema.parse({
        appVersion: 'hommik-simulator/30',
        osVersion: 'Node simulator/' + process.platform,
        uptimeSec: Math.floor((performance.now() - started) / 1000),
        cpuTempC: null,
        freeDiskBytes: null,
        wifiSignalDbm: null,
        currentScene: null,
        lastError: null,
      });
      const pulse = await http.call(
        path + '/heartbeat',
        heartbeatSchema,
        'POST',
        heartbeat,
        credential.deviceToken,
      );
      summary.heartbeats++;
      if (!pulse.paired) {
        summary.skipped++;
        return;
      }
      const feed = await http.call(
        path + '/feed',
        deviceFeedSchema,
        'GET',
        undefined,
        credential.deviceToken,
      );
      summary.feeds++;
      if (feed.deviceId !== credential.deviceId) throw new Error('Simulator feed device mismatch.');
      const status = await http.call(
        path + '/status',
        statusSchema,
        'GET',
        undefined,
        credential.deviceToken,
      );
      if (
        !status.device.paired ||
        status.device.id !== credential.deviceId ||
        status.generation !== pulse.generation ||
        feed.generation !== pulse.generation ||
        Date.parse(feed.validUntil) <= Date.now() ||
        Date.parse(feed.ownerLeaseExpiresAt) <= Date.now()
      ) {
        summary.skipped++;
        return;
      }
    }
  } catch (error) {
    if (!signal.aborted) throw error;
  }
  return summary;
}
