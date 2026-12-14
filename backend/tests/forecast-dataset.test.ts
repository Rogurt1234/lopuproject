import { beforeAll, afterAll, it, expect, vi } from 'vitest';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import path from 'node:path';
import { db } from '../src/db/client.js';
import { config } from '../src/config.js';
import { exportForecastDataset } from '../src/services/forecast/dataset.js';
const previous = { MOCK_MODE: config.MOCK_MODE, FORECAST_DATA_DIR: config.FORECAST_DATA_DIR };
let folder = '';
beforeAll(async () => {
  folder = await mkdtemp(path.resolve('.test-forecast-dataset-'));
  Object.assign(config, { MOCK_MODE: false, FORECAST_DATA_DIR: folder });
  const validAt = new Date('2026-06-01T00:00:00Z');
  for (const [kind, origin, suffix] of [
    ['price', 'real', 'price'],
    ['weather-forecast', 'real', 'forecast'],
    ['weather-actual', 'real', 'actual'],
    ['system', 'real', 'system'],
    ['calendar', 'real', 'calendar'],
    ['price', 'fixture', 'fixture'],
  ] as const)
    await db.forecastObservation.create({
      data: {
        id: 'dataset-v9-test-' + suffix,
        kind,
        origin,
        provider: 'dataset-test',
        area: 'EE',
        pointId: 'dataset-v9-test-' + suffix,
        validAt,
        to: new Date(+validAt + 3600000),
        availableAt: new Date('2026-05-31T14:00:00Z'),
        provenance:
          kind === 'price'
            ? 'historical-final'
            : kind === 'weather-forecast'
              ? 'as-issued'
              : 'observed',
        values: { price: -10, temperature: 7 },
      },
    });
});
afterAll(async () => {
  await db.forecastObservation.deleteMany({ where: { provider: 'dataset-test' } });
  Object.assign(config, previous);
  if (!folder.startsWith(path.resolve('.test-forecast-dataset-')))
    throw new Error('Unsafe test cleanup');
  await rm(folder, { recursive: true, force: true });
  await db.$disconnect();
});
it('exports real price/original-forecast rows while excluding observations, calendars and fixtures', async () => {
  const result = await exportForecastDataset();
  const contents = await readFile(path.join(folder, 'datasets', result.id + '.jsonl'), 'utf8');
  const rows = contents
    .trim()
    .split('\n')
    .map(
      (line) => JSON.parse(line) as { kind: string; pointId: string; values: { price: number } },
    );
  expect(
    rows
      .filter((row) => row.pointId.startsWith('dataset-v9-test-'))
      .map((row) => row.kind)
      .sort(),
  ).toEqual(['price', 'weather-forecast']);
  expect(rows.every((row) => ['price', 'weather-forecast'].includes(row.kind))).toBe(true);
  expect(rows.find((row) => row.pointId === 'dataset-v9-test-price')!.values.price).toBe(-10);
  expect(createHash('sha256').update(contents).digest('hex')).toBe(result.id);
  expect(result.rows).toBe(rows.length);
  expect((await exportForecastDataset()).id).toBe(result.id);
});
it('rejects fixture-mode export before writing a production dataset', async () => {
  config.MOCK_MODE = true;
  await expect(exportForecastDataset()).rejects.toThrow('mock observations');
  config.MOCK_MODE = false;
});
it('continues past a wholly excluded page and refuses an empty real dataset', async () => {
  const row = await db.forecastObservation.findUniqueOrThrow({
    where: { id: 'dataset-v9-test-price' },
  });
  const query = vi.spyOn(db.forecastObservation, 'findMany');
  try {
    query
      .mockResolvedValueOnce([{ ...row, id: '0', kind: 'weather-actual' }])
      .mockResolvedValueOnce([{ ...row, id: '1' }])
      .mockResolvedValueOnce([]);
    const result = await exportForecastDataset();
    expect(result.rows).toBe(1);
    query.mockResolvedValueOnce([]);
    await expect(exportForecastDataset()).rejects.toThrow('No real price observations');
  } finally {
    query.mockRestore();
  }
});
