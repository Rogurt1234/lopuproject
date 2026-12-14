import { DateTime } from 'luxon';
import { db } from '../../src/db/client.js';
import { config } from '../../src/config.js';
import { forecastAccuracySchema } from '../../src/api/forecast-types.js';
import { displaySettingsSchema } from '../../src/api/device-types.js';
import raw from './data/v9-forecast.json' with { type: 'json' };
export const forecastFixtureDocument = raw;
function guard() {
  if (config.NODE_ENV !== 'test') throw new Error('Forecast fixtures require explicit the isolated test runner.');
}
export function mockForecastAccuracy() {
  guard();
  return forecastAccuracySchema.parse({
    ...raw.responses.accuracy,
    evaluatedAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  });
}
export async function loadForecastFixtures() {
  guard();
  const now = DateTime.now().setZone('Europe/Tallinn'),
    start = now.startOf('day').plus({ days: 1 }),
    end = start.plus({ days: 7 }),
    slots = [];
  for (let at = start; +at < +end; at = at.plus({ hours: 1 })) {
    const p50 =
      45 + 35 * Math.sin(((at.hour - 6) * Math.PI) / 12) + at.diff(start, 'days').days * 2;
    slots.push({
      from: at.toUTC().toISO()!,
      to: at.plus({ hours: 1 }).toUTC().toISO()!,
      p10: p50 - 25,
      p50,
      p90: p50 + 45,
      confidence: 'low',
      modelVersion: raw.responses.forecast.modelVersion!,
      engine: 'lightgbm',
    });
  }
  const display = await db.device.findUnique({ where: { id: 'fixture-wall-display' } });
  if (display) {
    const settings = displaySettingsSchema.parse(display.settings);
    if (!settings.scenes.some((scene) => scene.type === 'electricity-week')) {
      settings.scenes.push({ type: 'electricity-week', enabled: true, durationSec: 20 });
      settings.revision++;
      await db.device.update({ where: { id: display.id }, data: { settings } });
    }
  }
  await db.forecastSnapshot.upsert({
    where: { id: 'fixture-forecast-snapshot' },
    create: {
      id: 'fixture-forecast-snapshot',
      modelVersion: raw.responses.forecast.modelVersion!,
      generatedAt: now.toJSDate(),
      expiresAt: now.plus({ hours: 24 }).toJSDate(),
      payload: {
        slots,
        modelVersion: raw.responses.forecast.modelVersion!,
        generatedAt: now.toUTC().toISO()!,
        warnings: ['MOCK_FIXTURE_NOT_BACKTEST_EVIDENCE'],
      },
      origin: 'fixture',
    },
    update: {
      generatedAt: now.toJSDate(),
      expiresAt: now.plus({ hours: 24 }).toJSDate(),
      payload: {
        slots,
        modelVersion: raw.responses.forecast.modelVersion!,
        generatedAt: now.toUTC().toISO()!,
        warnings: ['MOCK_FIXTURE_NOT_BACKTEST_EVIDENCE'],
      },
    },
  });
}
