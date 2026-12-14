import { writeFile } from 'node:fs/promises';

process.env.SESSION_SECRET ??= 'openapi-generation-only-configuration';
const { openApiDocument } = await import('../src/api/schemas.js');
await writeFile(new URL('../openapi.json', import.meta.url), JSON.stringify(openApiDocument(), null, 2) + '\n');
