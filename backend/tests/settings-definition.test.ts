import { beforeAll, expect, it } from 'vitest';
import { z } from 'zod';
import { seed } from '../src/db/seed.js';
import { defaultPreferences } from '../src/services/preferences.js';
import { settingsDefinitions } from '../src/services/settings-definition.js';
import { endpoints, openApiDocument } from '../src/api/schemas.js';
import { canonicalModel } from '../src/api/conventions/representation.js';
import { flagKeys } from '../src/services/admin/flag-catalog.js';
import { operationId } from '../src/api/documentation-types.js';
import type { SettingSection } from '../src/api/settings-schema-types.js';

let sections: SettingSection[] = [];
beforeAll(async () => {
  await seed();
  sections = settingsDefinitions(await defaultPreferences());
}, 60000);
const object = (value: unknown) => z.record(z.string(), z.unknown()).parse(value);
function schemaAt(schema: unknown, path: string) {
  const found = schemasAt(schema, path.split('/').slice(1), path);
  expect(found, path).toHaveLength(1);
  return found[0]!;
}
function schemasAt(schema: unknown, keys: string[], path: string): Record<string, unknown>[] {
  let node = object(schema);
  if (!keys.length) return [node];
  const alternatives = node.oneOf ?? node.anyOf;
  if (Array.isArray(alternatives))
    return alternatives.flatMap((branch) => schemasAt(branch, keys, path));
  const [key, ...remaining] = keys;
  const properties = object(node.properties);
  if (!properties[key!])
    throw new Error(
      'Missing schema pointer ' +
        path +
        ' at ' +
        key +
        '; fields: ' +
        Object.keys(properties).join(', '),
    );
  return schemasAt(properties[key!], remaining, path);
}
function field(section: string, path: string) {
  const result = sections
    .find((row) => row.id === section)
    ?.fields.find((row) => row.path === path);
  expect(result, section + ':' + path).toBeDefined();
  return result!;
}
it('materializes complete sorted metadata from native schemas and real default producers', () => {
  expect(sections).toHaveLength(16);
  expect(sections.map((row) => row.id)).toEqual(
    sections.map((row) => row.id).sort((a, b) => a.localeCompare(b, 'en')),
  );
  expect(sections.flatMap((row) => row.fields)).toHaveLength(89);
  expect(field('location', 'location.cityId').default).toBe('tallinn');
  expect(field('energy', 'energy.sellerMarginCentsKwh').unit).toBe('c/kWh');
  expect(field('energy', 'energy.fuseAmps').default).toBe(25);
  expect(field('energy', 'energy.showVat').allowedValues).toEqual([true]);
  expect(field('forecast', 'notifyChanges').default).toBe(false);
  expect(field('forecast', 'minChangeCentsKwh').default).toBe(2);
  expect(field('forecast', 'minChangePercent').default).toBe(25);
  expect(field('email', 'categories.invites').default).toBe(true);
  expect(
    sections
      .find((row) => row.id === 'push')!
      .fields.filter((row) => row.path.startsWith('categories.'))
      .every((row) => row.default === false),
  ).toBe(true);
});
it('keeps owner analytics scope and explicit consent separate from device ownership', () => {
  const section = sections.find((row) => row.id === 'device-analytics')!;
  expect(section.read.path).toBe('/api/v1/me/analytics-settings');
  expect(section.write.path).toBe('/api/v1/me/analytics-settings');
  expect(field('device-analytics', 'enabled')).toMatchObject({ default: false, sensitive: true });
  expect(field('analytics', 'enabled')).toMatchObject({ default: false, sensitive: true });
  expect(sections.find((row) => row.id === 'forecast')!.read.valuePath).toBe('/settings');
});
it('retains three stored languages while translating all human metadata', () => {
  expect(field('display', 'display.language').allowedValues).toEqual(['et', 'en']);
  expect(field('display', 'display.language').valueLabels).toHaveLength(2);
  for (const section of sections)
    for (const row of section.fields) {
      expect(Object.keys(row.label).sort()).toEqual(['en', 'et']);
      if (row.capability) expect(flagKeys.has(row.capability)).toBe(true);
    }
});
it('allows every settings reader to use the owner session without a device token', () => {
  const paths = object(openApiDocument().paths);
  for (const section of sections) {
    const operation = object(object(paths[section.read.path]).get);
    const security = z.array(z.record(z.string(), z.unknown())).parse(operation.security);
    expect(
      security.some((rule) => 'cookieSession' in rule),
      section.read.path,
    ).toBe(true);
  }
});
it('annotates real array-item controls without flattening the scene default', () => {
  const scenes = field('device-display', 'scenes');
  expect(Array.isArray(scenes.default)).toBe(true);
  const properties = object(object(scenes.inputSchema.items).properties);
  expect(Object.keys(object(object(properties.enabled)['x-hommik-label']))).toHaveLength(2);
  expect(z.array(z.unknown()).parse(object(properties.type)['x-hommik-value-labels'])).toHaveLength(
    11,
  );
  expect(field('energy', 'energy.fixedPriceCentsKwh').dependsOn).toEqual([
    { path: 'energy.contract', equals: 'fixed' },
  ]);
  expect(field('energy', 'energy.package').options?.filters).toEqual([
    { field: 'operator', valueFrom: 'energy.operator' },
  ]);
});
it('points every option to an actual public collection and its value/label fields', () => {
  for (const section of sections)
    for (const row of section.fields) {
      const option = row.options;
      if (!option) continue;
      const url = new URL(option.path, 'http://hommik.invalid');
      const endpoint = endpoints.find(
        (item) => item.method === 'get' && '/api/v1' + item.path === url.pathname,
      )!;
      expect(endpoint, option.path).toBeDefined();
      expect(option.operationId).toBe(operationId('GET', url.pathname));
      const schema = z.toJSONSchema(
        option.mediaType === 'application/json'
          ? endpoint.response!
          : canonicalModel(endpoint).schema,
        { target: 'draft-2020-12' },
      );
      const array = schemaAt(schema, option.itemsPath);
      expect(array.type, option.path + ' ' + option.itemsPath).toBe('array');
      for (const key of [option.valueField, option.labelField])
        expect(schemasAt(array.items, key.split('.'), key), option.path + ' ' + key).toBeDefined();
    }
});
