import { writeFile, mkdir } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { createHash } from 'node:crypto';
const source =
  'https://raw.githubusercontent.com/unicode-org/cldr/main/common/supplemental/windowsZones.xml';
async function download(url) {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(8000), redirect: 'error' });
      if (!response.ok) throw new Error('HTTP ' + response.status);
      const text = await response.text();
      if (Buffer.byteLength(text) > 200000) throw new Error('Source too large');
      return text;
    } catch (error) {
      if (attempt) throw error;
      await delay(200);
    }
  }
  throw new Error('Source unavailable');
}
const xml = await download(source),
  license = await download('https://raw.githubusercontent.com/unicode-org/cldr/main/LICENSE'),
  zones = {};
for (const match of xml.matchAll(/<mapZone other="([^"]+)" territory="001" type="([^"]+)"\s*\/>/g))
  zones[match[1]] = match[2].split(' ')[0];
if (Object.keys(zones).length < 100 || Object.keys(zones).length > 200)
  throw new Error('Unexpected CLDR mapping size');
await mkdir('src/data', { recursive: true });
await mkdir('licenses', { recursive: true });
await writeFile('src/data/windows-zones.json', JSON.stringify(zones, null, 2) + '\n');
await writeFile('licenses/CLDR.txt', license);
await writeFile(
  'src/data/windows-zones.source.json',
  JSON.stringify(
    {
      source,
      checkedAt: new Date().toISOString(),
      sha256: createHash('sha256').update(xml).digest('hex'),
      license: 'Unicode-3.0',
      entries: Object.keys(zones).length,
    },
    null,
    2,
  ) + '\n',
);
console.log(JSON.stringify({ entries: Object.keys(zones).length, source }));
