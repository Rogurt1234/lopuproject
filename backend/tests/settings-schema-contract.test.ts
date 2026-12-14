import { expect, it } from 'vitest';
import { z } from 'zod';
import copy from '../src/api/settings-copy.json' with { type: 'json' };
import fixture from '../tests/mocks/data/v31-settings-schema.json' with { type: 'json' };
import {
  settingsCatalogueSchema,
  settingsCatalogueQuerySchema,
} from '../src/api/settings-schema-types.js';
import { preferencesDocumentSchema } from '../src/api/preferences-types.js';
import { displaySettingsSchema } from '../src/api/device-types.js';
import { emailSettingsPatchSchema } from '../src/api/email-types.js';
import { pushSettingsPatchSchema } from '../src/api/push-types.js';
import { forecastSettingsSchema } from '../src/api/forecast-types.js';
import { uiTextSchema } from '../src/lib/ui-locale.js';
import { endpoints } from '../src/api/schemas.js';
import { operationId } from '../src/api/documentation-types.js';

const record = (value: unknown) => z.record(z.string(), z.unknown()).parse(value);
const fields = record(copy.fields),
  aliases = record(copy.aliases),
  values = record(copy.values);
const json = (schema: z.ZodType) => record(z.toJSONSchema(schema, { target: 'draft-2020-12' }));
const nodes: { path: string; schema: Record<string, unknown> }[] = [];
function collect(schema: unknown, path: string) {
  const node = record(schema);
  if (node.properties)
    for (const [key, child] of Object.entries(record(node.properties)))
      collect(child, path ? `${path}.${key}` : key);
  else nodes.push({ path, schema: node });
}
const preferences = record(json(preferencesDocumentSchema).properties);
for (const key of [
  'location',
  'features',
  'news',
  'energy',
  'markets',
  'map',
  'transport',
  'notifications',
  'display',
  'readingHistoryEnabled',
])
  collect(preferences[key], key);
collect(json(emailSettingsPatchSchema), 'email');
collect(json(pushSettingsPatchSchema), 'push');
collect(json(forecastSettingsSchema), 'forecast');
for (const [key, node] of Object.entries(record(json(displaySettingsSchema).properties)))
  if (!['revision', 'updatedAt'].includes(key)) collect(node, `device.${key}`);
nodes.push(
  { path: 'analytics.enabled', schema: { type: 'boolean' } },
  { path: 'device-analytics.enabled', schema: { type: 'boolean' } },
);

it('validates the exact planned response and its six-language field/choice labels', () => {
  settingsCatalogueQuerySchema.parse(fixture.request);
  settingsCatalogueSchema.parse(fixture.response);
  expect(json(settingsCatalogueSchema).$defs).toBeUndefined();
});
it.each(nodes)('describes the actual writable field $path in all six languages', ({ path }) => {
  const key = typeof aliases[path] === 'string' ? aliases[path] : path;
  z.object({ label: uiTextSchema, help: uiTextSchema }).strict().parse(fields[key]);
});
it('keeps metadata aliases valid and distinct from their targets', () => {
  for (const [alias, target] of Object.entries(aliases)) {
    expect(fields[alias]).toBeUndefined();
    expect(typeof target).toBe('string');
    expect(fields[z.string().parse(target)]).toBeDefined();
  }
});
it('labels every actual string enum, including nested array choices', () => {
  const choices = new Set<string>();
  function visit(value: unknown) {
    if (!value || typeof value !== 'object') return;
    if (!Array.isArray(value)) {
      const node = record(value);
      if (Array.isArray(node.enum))
        for (const choice of node.enum) if (typeof choice === 'string') choices.add(choice);
      if (typeof node.const === 'string') choices.add(node.const);
    }
    for (const child of Object.values(value)) visit(child);
  }
  for (const node of nodes) visit(node.schema);
  expect(choices.size).toBeGreaterThan(40);
  for (const choice of choices) uiTextSchema.parse(values[choice]);
});
it('includes every specified section and omits unsupported metadata sections', () => {
  expect(Object.keys(copy.sections).sort()).toEqual(
    [
      'location',
      'features',
      'news',
      'energy',
      'markets',
      'map',
      'transport',
      'notifications',
      'display',
      'privacy',
      'email',
      'push',
      'analytics',
      'forecast',
      'device-display',
      'device-analytics',
    ].sort(),
  );
  for (const section of Object.values(copy.sections))
    z.object({ label: uiTextSchema, help: uiTextSchema }).strict().parse(section);
});
it('binds example reads, writes and options to existing native operations', () => {
  const data = settingsCatalogueSchema.parse(fixture.response);
  for (const section of data.items) {
    for (const binding of [
      section.read,
      section.write,
      ...section.fields.flatMap((field) =>
        field.options ? [{ ...field.options, method: 'GET' }] : [],
      ),
    ]) {
      const pathname = binding.path.split('?')[0]!;
      const path = pathname.replace('/api/v1', '').replaceAll('{id}', ':id');
      const endpoint = endpoints.find(
        (row) => row.method === binding.method.toLowerCase() && row.path === path,
      );
      expect(endpoint, binding.path).toBeDefined();
      expect(binding.operationId).toBe(operationId(binding.method, pathname));
    }
  }
});
it.each([
  { scope: 'other' },
  { limit: 0 },
  { limit: 101 },
  { limit: 1.5 },
  { cursor: '' },
  { scope: 'all', extra: 1 },
])('rejects invalid catalogue query %j', (query) => {
  expect(settingsCatalogueQuerySchema.safeParse(query).success).toBe(false);
});
