import { z } from 'zod';
import { homeEntitySchema, type HomeEntity } from '../api/home-types.js';
const stateSchema = z.object({
  entity_id: z.string().max(150),
  state: z.string(),
  attributes: z.record(z.string(), z.unknown()),
});
const number = (value: unknown) =>
  typeof value === 'number' && Number.isFinite(value)
    ? value
    : typeof value === 'string' && value.trim() && Number.isFinite(Number(value))
      ? Number(value)
      : null;
const text = (value: unknown, max = 80) => (typeof value === 'string' ? value.slice(0, max) : null);
const celsius = (value: unknown, unit: unknown) => {
  const n = number(value);
  return n === null ? null : unit === '°F' ? ((n - 32) * 5) / 9 : unit === '°C' ? n : null;
};
const scaled = (value: unknown, unit: unknown, units: Record<string, number>) => {
  const n = number(value),
    scale = typeof unit === 'string' ? units[unit] : undefined;
  return n === null || scale === undefined ? null : n * scale;
};
const humidity = (value: unknown) => {
  const n = number(value);
  return n !== null && n >= 0 && n <= 100 ? n : null;
};
export function haEntities(
  integrationId: string,
  input: unknown,
  at = new Date().toISOString(),
  preferred: string[] = [],
  climateUnit: string | null = null,
) {
  const priority = (value: unknown) =>
    value &&
    typeof value === 'object' &&
    'entity_id' in value &&
    typeof value.entity_id === 'string' &&
    preferred.includes(value.entity_id)
      ? 0
      : 1;
  const rows = z
      .array(z.unknown())
      .max(10000)
      .parse(input)
      .sort((a, b) => priority(a) - priority(b)),
    items: HomeEntity[] = [];
  let total = 0;
  for (const raw of rows) {
    const parsed = stateSchema.safeParse(raw);
    if (!parsed.success) continue;
    const row = parsed.data,
      domain = row.entity_id.split('.')[0];
    if (!['light', 'switch', 'climate', 'sensor'].includes(domain ?? '')) continue;
    total++;
    if (items.length >= 100) continue;
    const a = row.attributes,
      unit =
        domain === 'climate'
          ? text(a.temperature_unit ?? climateUnit, 40)
          : text(a.unit_of_measurement, 40),
      deviceClass = text(a.device_class),
      available = !['unknown', 'unavailable'].includes(row.state),
      isTemp = deviceClass === 'temperature' || ['°C', '°F'].includes(unit ?? '');
    items.push(
      homeEntitySchema.parse({
        integrationId,
        id: row.entity_id,
        name: text(a.friendly_name) ?? row.entity_id.slice(0, 80),
        domain,
        state: row.state.slice(0, 100),
        unit,
        deviceClass,
        temperatureC:
          domain === 'climate'
            ? celsius(a.current_temperature, a.temperature_unit ?? unit)
            : isTemp
              ? celsius(row.state, unit)
              : null,
        targetC: domain === 'climate' ? celsius(a.temperature, a.temperature_unit ?? unit) : null,
        minC: domain === 'climate' ? celsius(a.min_temp, a.temperature_unit ?? unit) : null,
        maxC: domain === 'climate' ? celsius(a.max_temp, a.temperature_unit ?? unit) : null,
        humidityPct:
          deviceClass === 'humidity'
            ? humidity(row.state)
            : domain === 'climate'
              ? humidity(a.current_humidity)
              : null,
        powerW:
          deviceClass === 'power' ? scaled(row.state, unit, { W: 1, kW: 1000, MW: 1000000 }) : null,
        energyKwh:
          deviceClass === 'energy'
            ? scaled(row.state, unit, { Wh: 0.001, kWh: 1, MWh: 1000 })
            : null,
        available,
        updatedAt: at,
        stale: false,
      }),
    );
  }
  return { entities: items, truncated: total > items.length };
}
export function shellyEntities(
  integrationId: string,
  name: string,
  input: unknown,
  at = new Date().toISOString(),
) {
  const object = z.record(z.string(), z.unknown()).parse(input),
    items: HomeEntity[] = [];
  for (const [key, value] of Object.entries(object)) {
    if (!/^switch:\d+$/.test(key) || !value || typeof value !== 'object') continue;
    const v = z
      .object({
        output: z.boolean(),
        apower: z.number().optional(),
        aenergy: z.object({ total: z.number() }).optional(),
        errors: z.array(z.string()).optional(),
      })
      .safeParse(value);
    if (!v.success) continue;
    items.push(
      homeEntitySchema.parse({
        integrationId,
        id: key,
        name: (name + ' ' + key).slice(0, 80),
        domain: 'switch',
        state: v.data.output ? 'on' : 'off',
        unit: null,
        deviceClass: null,
        temperatureC: null,
        targetC: null,
        minC: null,
        maxC: null,
        humidityPct: null,
        powerW: v.data.apower ?? null,
        energyKwh: v.data.aenergy ? v.data.aenergy.total / 1000 : null,
        available: !v.data.errors?.length,
        updatedAt: at,
        stale: false,
      }),
    );
  }
  return items;
}
