import { expect, it } from 'vitest';
import { scanServedUtf8 } from '../scripts/check-utf8.js';
import { mapPresets } from '../src/services/maps/presets.js';
it('scans all tracked and new backend seed/served JSON values and TypeScript string literals for double encoding', async () => {
  const report = await scanServedUtf8();
  expect(report.files).toBeGreaterThan(300);
  expect(report.issues).toEqual([]);
}, 60000);
it('keeps the historically corrupted preset literals in UTF-8', () => {
  const text = JSON.stringify(mapPresets);
  expect(text).toContain('Läänemeri');
  expect(text).toContain('Lähis-Ida');
});
