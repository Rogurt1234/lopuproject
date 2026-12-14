import { useQuery } from '@tanstack/react-query';
import type { Geometry } from 'geojson';
import { useEffect, useMemo, useState } from 'react';
import type { Interconnector } from '../api/deviceTypes';
import { v10, type LayerFeature } from '../api/v10';
import { PageHeader } from '../components/PageHeader';
import { QueryView } from '../components/QueryView';
import { SkeletonLines } from '../components/Skeleton';
import { StaleNote } from '../components/StaleNote';
import { localName } from '../i18n/localise';
import { useI18n } from '../i18n/I18nProvider';
import { geometryPath, linePath, loadDetailedCountries, projector } from '../onboarding/geo';

const BBOX: [number, number, number, number] = [20.5, 57.2, 30.5, 61.1];
const MAP_W = 760;
const MIX_COLOURS = ['bg-series-1', 'bg-series-2', 'bg-series-3', 'bg-series-4', 'bg-series-5'];
const STATUS_STROKE: Record<string, string> = { normal: 'stroke-cheap', reduced: 'stroke-amber', outage: 'stroke-dear', unknown: 'stroke-muted' };

/**
 * /laanemeri: cables and power links across the Baltic (thickness = flow, arrow = direction, colour
 * = status), the links as a departure board, Estonia's production mix and reported incidents.
 */
export default function BalticPage() {
  const { t, fmt, lang } = useI18n();
  const baltic = useQuery({ queryKey: ['baltic'], queryFn: v10.baltic, refetchInterval: 5 * 60_000 });
  const ships = useQuery({ queryKey: ['baltic-ships'], queryFn: () => v10.layer('ships', { bbox: BBOX.join(','), zoom: 5 }), retry: false });
  const cables = useQuery({ queryKey: ['layer', 'cables', 'baltic'], queryFn: () => v10.layer('cables', { bbox: BBOX.join(','), zoom: 5 }) });
  const links = baltic.data?.interconnectors?.interconnectors ?? [];
  const grid = baltic.data?.grid ?? null;
  const incidents = baltic.data?.incidents?.incidents ?? [];
  const mixTotal = (grid?.mix ?? []).reduce((sum, part) => sum + Math.max(0, part.mw), 0);

  return (
    <div>
      <PageHeader title={t.baltic.title} lead={t.baltic.lead} />
      <div className="grid gap-10 py-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <figure className="min-w-0">
          <BalticMap features={cables.data?.features ?? []} links={links} />
          <figcaption className="mt-2 space-y-1 text-xs text-muted">
            <span className="flex flex-wrap gap-x-4 gap-y-1">
              <Legend className="bg-cheap" label={t.baltic.statusNormal} />
              <Legend className="bg-amber" label={t.baltic.statusReduced} />
              <Legend className="bg-dear" label={t.baltic.statusOutage} />
              <Legend className="bg-muted" label={t.baltic.cable} />
            </span>
            <span className="block">{t.baltic.mapNote}</span>
            {cables.data?.attribution && <span className="block">{cables.data.attribution}</span>}
          </figcaption>
          <p className="mt-3 text-sm text-muted">
            {ships.data?.available === false || ships.isError ? t.baltic.shipsUnavailable : null}
          </p>
        </figure>

        <div className="min-w-0 space-y-8">
          <section aria-labelledby="links-heading">
            <h2 id="links-heading" className="border-b border-rule pb-2 font-serif text-xl font-semibold">
              {t.baltic.links}
            </h2>
            <QueryView query={baltic} skeleton={<SkeletonLines count={4} />}>
              {() => (
                <table className="mt-2 w-full bg-board text-sm text-board-ink">
                  <thead className="text-left text-xs text-board-muted">
                    <tr>
                      <th scope="col" className="px-3 py-2 font-normal">{t.display.scenes.link}</th>
                      <th scope="col" className="px-3 py-2 text-right font-normal">{t.display.scenes.flow}</th>
                      <th scope="col" className="px-3 py-2 text-right font-normal">{t.display.scenes.status}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-board-rule">
                    {links.map((link) => (
                      <tr key={link.id}>
                        <th scope="row" className="px-3 py-2 text-left font-medium">
                          {link.name}
                          <span className="block text-xs font-normal text-board-muted">{direction(link)}</span>
                        </th>
                        <td className="px-3 py-2 text-right tabular-nums">
                          {link.flowMw === null ? '–' : `${fmt.number(Math.abs(link.flowMw), 0)} MW`}
                          {link.nominalCapacityMw !== null && <span className="block text-xs text-board-muted">/ {fmt.number(link.nominalCapacityMw, 0)} MW</span>}
                        </td>
                        <td className={`px-3 py-2 text-right ${link.status === 'normal' ? 'text-board-up' : link.status === null ? 'text-board-muted' : 'text-board-down'}`}>
                          {t.display.scenes.linkStatus(link.status ?? 'unknown')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </QueryView>
            <p className="mt-2 text-xs text-muted">{t.baltic.flowNote}</p>
          </section>

          {grid && (
            <section aria-labelledby="grid-heading">
              <h2 id="grid-heading" className="border-b border-rule pb-2 font-serif text-xl font-semibold">
                {t.baltic.grid}
              </h2>
              {grid.available ? (
                <>
                  <p className="mt-2 text-sm">
                    {t.onboarding.features.gridNow(fmt.number(grid.productionMw ?? 0, 0), fmt.number(grid.consumptionMw ?? 0, 0))}
                    {grid.systemBalanceMw !== null && <span className="text-muted"> · {t.baltic.balance(fmt.signed(grid.systemBalanceMw, 0))}</span>}
                  </p>
                  <div className="mt-2 flex h-5 w-full gap-[2px]" role="img" aria-label={grid.mix.map((part) => `${localName(part, lang)} ${fmt.number(part.mw, 0)} MW`).join(', ')}>
                    {grid.mix.map((part, index) => (
                      <span key={part.id} className={`h-full ${MIX_COLOURS[index % MIX_COLOURS.length]}`} style={{ width: `${mixTotal ? (Math.max(0, part.mw) / mixTotal) * 100 : 0}%` }} />
                    ))}
                  </div>
                  <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                    {grid.mix.map((part, index) => (
                      <li key={part.id} className="flex items-center gap-1.5">
                        <span aria-hidden="true" className={`size-2.5 ${MIX_COLOURS[index % MIX_COLOURS.length]}`} />
                        {localName(part, lang)} {fmt.number(part.mw, 0)} MW
                        {part.derived && <span className="text-xs text-muted">({t.baltic.derived})</span>}
                      </li>
                    ))}
                  </ul>
                  <div className="mt-2">
                    <StaleNote updatedAt={grid.observedAt ?? grid.updatedAt} stale={grid.stale} />
                  </div>
                </>
              ) : (
                <p className="mt-2 text-sm text-muted">{t.state.unavailable}</p>
              )}
            </section>
          )}

          <section aria-labelledby="incidents-heading">
            <h2 id="incidents-heading" className="border-b border-rule pb-2 font-serif text-xl font-semibold">
              {t.baltic.incidents}
            </h2>
            {incidents.length === 0 ? (
              <p className="mt-2 text-sm text-muted">{t.baltic.noIncidents}</p>
            ) : (
              <ol className="mt-2 border-l border-rule">
                {incidents.map((incident) => (
                  <li key={incident.id} className="relative pb-4 pl-4">
                    <span aria-hidden="true" className={`absolute -left-[5px] top-1.5 size-2.5 rounded-full ${incident.endedAt ? 'bg-muted' : 'bg-dear'}`} />
                    <p className="text-xs text-muted">
                      <time dateTime={incident.startedAt}>{fmt.fullDate(incident.startedAt.slice(0, 10))}</time>
                      {' · '}
                      {incident.endedAt ? t.baltic.ended(fmt.fullDate(incident.endedAt.slice(0, 10))) : t.baltic.ongoing}
                    </p>
                    <p className="text-sm">{incident.title}</p>
                    <a href={incident.sourceUrl} className="text-xs text-accent underline" rel="noreferrer">
                      {incident.source}
                    </a>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

function direction(link: Interconnector): string {
  if (link.flowMw === null) return `${link.from} – ${link.to}`;
  return link.flowMw >= 0 ? `${link.from} → ${link.to}` : `${link.to} → ${link.from}`;
}

function Legend({ className, label }: { className: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span aria-hidden="true" className={`inline-block h-1 w-4 ${className}`} />
      {label}
    </span>
  );
}

/**
 * A light atlas of the Baltic (1:50m outlines) with the cables and power links. Interconnectors are
 * drawn between their landing regions: thicker for more flow, an arrowhead for its direction.
 */
function BalticMap({ features, links }: { features: LayerFeature[]; links: Interconnector[] }) {
  const { t, fmt } = useI18n();
  const [land, setLand] = useState<{ iso2: string; geometry: Geometry }[]>([]);
  useEffect(() => {
    let alive = true;
    void loadDetailedCountries().then((countries) => alive && setLand(countries));
    return () => {
      alive = false;
    };
  }, []);
  const { project, height } = useMemo(() => projector(BBOX, MAP_W), []);
  const landPaths = useMemo(() => land.map((country) => ({ iso2: country.iso2, d: geometryPath(country.geometry, project) })), [land, project]);

  // Terminals by asset; line routes as they come.
  const terminals = new Map<string, number[][]>();
  const routes: { id: string; d: string }[] = [];
  for (const feature of features) {
    const data = feature.properties.data as Record<string, unknown> | undefined;
    const asset = typeof data?.assetId === 'string' ? data.assetId : null;
    if (feature.geometry.type === 'Point' && asset) {
      const point = feature.geometry.coordinates as number[];
      terminals.set(asset, [...(terminals.get(asset) ?? []), point]);
    } else if (feature.geometry.type === 'LineString') {
      routes.push({ id: feature.id, d: linePath(feature.geometry.coordinates as number[][], project) });
    } else if (feature.geometry.type === 'MultiLineString') {
      (feature.geometry.coordinates as number[][][]).forEach((line, index) => routes.push({ id: `${feature.id}-${index}`, d: linePath(line, project) }));
    }
  }
  const maxFlow = Math.max(1, ...links.map((link) => Math.abs(link.flowMw ?? 0)));

  return (
    <svg viewBox={`0 0 ${MAP_W} ${height.toFixed(0)}`} className="w-full border border-rule bg-[#dde3e6] dark:bg-[#17191d]" role="img" aria-label={t.baltic.mapLabel(links.map((link) => `${link.name} ${direction(link)} ${link.flowMw === null ? '' : `${fmt.number(Math.abs(link.flowMw), 0)} MW`}`).join('; '))}>
      <defs>
        <marker id="flow-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="4" markerHeight="4" orient="auto-start-reverse">
          <path d="M0 0L10 5L0 10z" className="fill-ink" />
        </marker>
      </defs>
      {landPaths.map((country) => (
        <path key={country.iso2 + country.d.length} d={country.d} className={`stroke-[#a9aaa4] dark:stroke-[#4b4f57] ${country.iso2 === 'EE' ? 'fill-[#f2efe6] dark:fill-[#34363b]' : 'fill-[#f7f6f1] dark:fill-[#2a2c31]'}`} strokeWidth={0.6} />
      ))}
      {routes.map((route) => (
        <path key={route.id} d={route.d} fill="none" className="stroke-muted" strokeWidth={1.2} strokeDasharray="4 3" />
      ))}
      {[...terminals.entries()].map(([asset, points]) => {
        if (points.length < 2) return null;
        const link = links.find((item) => item.id === asset);
        const [a, b] = points as [number[], number[]];
        const forward = (link?.flowMw ?? 0) >= 0;
        // Draw from the exporting side to the importing side, so the arrowhead shows the direction.
        const from = link && link.flowMw !== null ? (forward === (a[1] ?? 0) < (b[1] ?? 0) ? a : b) : a;
        const to = from === a ? b : a;
        const width = link ? 2 + (Math.abs(link.flowMw ?? 0) / maxFlow) * 6 : 1.2;
        return (
          <g key={asset}>
            <path
              d={linePath([from, to], project)}
              fill="none"
              strokeWidth={width}
              strokeLinecap="round"
              className={link ? (STATUS_STROKE[link.status ?? 'unknown'] ?? 'stroke-ink') : 'stroke-muted'}
              strokeDasharray={link ? undefined : '4 3'}
              markerEnd={link && link.flowMw !== null ? 'url(#flow-arrow)' : undefined}
            />
            {link && (
              <text x={project(((from[0] ?? 0) + (to[0] ?? 0)) / 2, ((from[1] ?? 0) + (to[1] ?? 0)) / 2)[0] + 8} y={project(((from[0] ?? 0) + (to[0] ?? 0)) / 2, ((from[1] ?? 0) + (to[1] ?? 0)) / 2)[1]} className="fill-ink text-[11px]">
                {link.name}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}
