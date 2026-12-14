import { useLayoutEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useIndexHeatmap } from '../api/queries';
import type { IndexHeatmap as IndexData, IndexSymbol, MarketIndex } from '../api/types';
import { QueryView } from '../components/QueryView';
import { Skeleton } from '../components/Skeleton';
import { useI18n } from '../i18n/I18nProvider';
import { prefersReducedMotion } from '../lib/motion';
import { squarify, type Tile } from '../lib/treemap';
import { duration, easing } from '../motion/tokens';
import { stockPath } from './paths';

/** Neutral within ±0.25 %, then three steps each way at 1 % and 2 %. Text on every step is `ink` (AA in both themes). */
const STEPS: { limit: number; up: string; down: string }[] = [
  { limit: 1, up: 'bg-heat-up-1', down: 'bg-heat-down-1' },
  { limit: 2, up: 'bg-heat-up-2', down: 'bg-heat-down-2' },
  { limit: Infinity, up: 'bg-heat-up-3', down: 'bg-heat-down-3' },
];
const FLAT = 0.25;

export function heatClass(change: number | null): string {
  if (change === null) return 'bg-sunken';
  if (Math.abs(change) < FLAT) return 'bg-heat-0';
  const step = STEPS.find((entry) => Math.abs(change) < entry.limit) ?? STEPS[STEPS.length - 1];
  return change > 0 ? (step?.up ?? '') : (step?.down ?? '');
}

const GAP = 2;
const SECTOR_LABEL = 14;

type Sector = IndexData['sectors'][number];
type Placed = { symbol: IndexSymbol; x: number; y: number; w: number; h: number; sector: string };

/**
 * The S&P 500 map shows its hundred largest companies, the other two every constituent. Tiles are sized by market cap;
 * an index whose caps the provider does not report gets equal tiles instead of an empty map.
 */
function constituents(data: IndexData): { sectors: Sector[]; size: (item: IndexSymbol) => number } {
  const top = data.index === 'sp500';
  const byCap = data.sectors.some((sector) => sector.symbols.some((item) => (item.marketCap ?? 0) > 0));
  const size = (item: IndexSymbol) => (byCap ? (item.marketCap ?? 0) : 1);
  const sectors = data.sectors
    .map((sector) => ({
      ...sector,
      symbols: sector.symbols.filter((item) => size(item) > 0 && (!top || item.isTop100 !== false)),
    }))
    .filter((sector) => sector.symbols.length > 0);
  return { sectors, size };
}

function layout(sectors: Sector[], size: (item: IndexSymbol) => number, width: number, height: number, lang: 'et' | 'en'): { tiles: Placed[]; labels: (Tile<Sector> & { name: string })[] } {
  const tiles: Placed[] = [];
  const labels: (Tile<Sector> & { name: string })[] = [];
  const boxes = squarify(
    sectors.map((sector) => ({ item: sector, value: sector.symbols.reduce((sum, item) => sum + size(item), 0) })),
    { x: 0, y: 0, w: width, h: height },
  );
  for (const box of boxes) {
    const name = box.item.sectorNames[lang] ?? box.item.sector;
    const labelled = box.w > 90 && box.h > 56;
    if (labelled) labels.push({ ...box, name });
    const top = labelled ? SECTOR_LABEL : 0;
    for (const cell of squarify(
      box.item.symbols.map((item) => ({ item, value: size(item) })),
      { x: box.x, y: box.y + top, w: box.w, h: box.h - top },
    )) {
      tiles.push({ symbol: cell.item, x: cell.x, y: cell.y, w: Math.max(0, cell.w - GAP), h: Math.max(0, cell.h - GAP), sector: name });
    }
  }
  return { tiles, labels };
}

/** One index as a treemap filling its box: tile area by market cap, colour by today's change. */
export function IndexHeatmap({ index, className = '' }: { index: MarketIndex; className?: string }) {
  const { t, fmt } = useI18n();
  const heatmap = useIndexHeatmap(index);
  const previous = heatmap.data?.previousTradingDay;
  return (
    <figure className={`flex min-h-0 min-w-0 flex-col gap-1.5 ${className}`}>
      <figcaption className="flex items-baseline justify-between gap-2 text-xs">
        <span className="truncate font-medium text-ink">{t.overview.indices[index]}</span>
        {previous && (
          <span className="whitespace-nowrap text-muted" title={fmt.fullDate(previous)}>{t.overview.previousTradingDay}</span>
        )}
      </figcaption>
      <div className="relative min-h-0 flex-1">
        <QueryView query={heatmap} skeleton={<Skeleton className="absolute inset-0 rounded-md" />}>
          {(data) => (data.available ? <Treemap data={data} /> : <p className="text-sm text-muted">{t.overview.indexUnavailable}</p>)}
        </QueryView>
      </div>
    </figure>
  );
}

function Treemap({ data }: { data: IndexData }) {
  const { t, fmt, lang } = useI18n();
  const navigate = useNavigate();
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [hover, setHover] = useState<Placed | null>(null);
  const previous = useRef(new Map<string, { x: number; y: number; w: number; h: number }>());
  const previousSize = useRef(size);

  useLayoutEffect(() => {
    const element = box.current;
    if (!element) return undefined;
    const measure = () => setSize({ w: element.clientWidth, h: element.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const members = constituents(data);
  const { tiles, labels } = layout(members.sectors, members.size, size.w, size.h, lang);

  // FLIP: when new values move tiles (not when the box itself resizes), each tile glides from its old place.
  useLayoutEffect(() => {
    const element = box.current;
    const resized = previousSize.current.w !== size.w || previousSize.current.h !== size.h;
    previousSize.current = size;
    const before = previous.current;
    const next = new Map<string, { x: number; y: number; w: number; h: number }>();
    for (const tile of tiles) next.set(tile.symbol.symbol, { x: tile.x, y: tile.y, w: tile.w, h: tile.h });
    previous.current = next;
    if (!element || resized || before.size === 0 || prefersReducedMotion()) return;
    element.querySelectorAll<HTMLElement>('[data-tile]').forEach((node) => {
      const id = node.dataset.tile ?? '';
      const from = before.get(id);
      const to = next.get(id);
      if (!from || !to || !to.w || !to.h) return;
      if (Math.abs(from.x - to.x) < 0.5 && Math.abs(from.y - to.y) < 0.5 && Math.abs(from.w - to.w) < 0.5 && Math.abs(from.h - to.h) < 0.5) return;
      node.animate(
        [{ transform: `translate(${from.x - to.x}px, ${from.y - to.y}px) scale(${from.w / to.w}, ${from.h / to.h})` }, { transform: 'none' }],
        { duration: duration.scene, easing: easing.standard },
      );
    });
  });

  const change = (item: IndexSymbol) => (item.changePct === null ? '–' : `${fmt.signed(item.changePct, 2)}%`);
  return (
    <div ref={box} className="absolute inset-0 overflow-hidden rounded-md" onPointerLeave={() => setHover(null)}>
      {labels.map((label) => (
        <span key={label.item.sectorId} aria-hidden="true" className="absolute truncate px-0.5 text-[10px] leading-[14px] text-muted" style={{ left: label.x, top: label.y, width: label.w - GAP }}>
          {label.name}
        </span>
      ))}
      {tiles.map((tile) => {
        const labelFits = tile.w >= Math.max(26, tile.symbol.symbol.length * 5 + 4) && tile.h >= 19;
        const label = labelFits && (
          <span className="max-w-full truncate px-0.5 text-[10px] font-semibold leading-tight">{tile.symbol.symbol}</span>
        );
        const className = `absolute flex origin-top-left flex-col items-center justify-center overflow-hidden rounded-[3px] text-ink outline-none hover:z-10 hover:outline hover:outline-2 hover:-outline-offset-2 hover:outline-ink focus-visible:z-10 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ink ${heatClass(tile.symbol.changePct)}`;
        const style = { left: tile.x, top: tile.y, width: tile.w, height: tile.h };
        // A tile smaller than a 24 px target is not a link of its own (too small to hit by touch or to focus usefully):
        // it still shows its card on hover and opens on click, and every stock is listed in the markets detail.
        if (tile.w < 24 || tile.h < 24)
          return (
            <div
              key={tile.symbol.symbol}
              data-tile={tile.symbol.symbol}
              aria-hidden="true"
              className={`${className} cursor-pointer`}
              style={style}
              onPointerEnter={() => setHover(tile)}
              onClick={() => navigate(stockPath(tile.symbol.symbol))}
            >{label}</div>
          );
        return (
          <Link
            key={tile.symbol.symbol}
            data-tile={tile.symbol.symbol}
            to={stockPath(tile.symbol.symbol)}
            aria-label={t.stocks.tileLabel(`${tile.symbol.symbol} ${change(tile.symbol)}`, tile.symbol.name)}
            onPointerEnter={() => setHover(tile)}
            onFocus={() => setHover(tile)}
            onBlur={() => setHover(null)}
            className={className}
            style={style}
          >
            {label}{' '}
            {labelFits && tile.h >= 34 && <span className="text-[10px] leading-tight tabular-nums">{change(tile.symbol)}</span>}
          </Link>
        );
      })}
      {hover && <HoverCard tile={hover} width={size.w} height={size.h} change={change(hover.symbol)} />}
    </div>
  );
}

/** One tooltip for the whole map, beside the tile under the pointer; it never covers that tile or moves the layout. */
function HoverCard({ tile, width, height, change }: { tile: Placed; width: number; height: number; change: string }) {
  const W = 176;
  const right = tile.x + tile.w + 6;
  const left = right + W <= width ? right : Math.max(0, tile.x - W - 6);
  const top = Math.min(Math.max(0, tile.y), Math.max(0, height - 64));
  return (
    <div role="tooltip" className="pointer-events-none absolute z-20 rounded-md border border-rule bg-surface px-2.5 py-1.5 text-xs" style={{ left, top, width: W }}>
      <p className="truncate font-medium">{tile.symbol.name}</p>
      <p className="flex justify-between gap-2 text-muted">
        <span className="truncate">{tile.sector}</span>
        <span className={`tabular-nums ${tile.symbol.changePct === null ? '' : tile.symbol.changePct >= 0 ? 'text-cheap' : 'text-dear'}`}>{change}</span>
      </p>
    </div>
  );
}

/** The colour key: −2 % … +2 % in the same steps as the tiles. */
export function HeatLegend() {
  const { t, fmt } = useI18n();
  const stops = [-2.5, -1.5, -0.5, 0, 0.5, 1.5, 2.5];
  return (
    <div className="flex items-center gap-2 text-[11px] text-muted" aria-hidden="true">
      <span className="hidden sm:inline">{t.overview.heatScale}</span>
      <span className="flex overflow-hidden rounded-sm">
        {stops.map((value) => (
          <span key={value} className={`h-2.5 w-5 ${heatClass(value)}`} />
        ))}
      </span>
      <span className="tabular-nums">
        {fmt.signed(-2, 0)}% … {fmt.signed(2, 0)}%
      </span>
    </div>
  );
}
