import { Prisma } from '@prisma/client';
import { z } from 'zod';
import copyInput from '../api/settings-copy.json' with { type: 'json' };
import { preferencesDocumentSchema, type PreferencesDocument } from '../api/preferences-types.js';
import { displaySettingsSchema, defaultDisplaySettings } from '../api/device-types.js';
import { emailSettingsPatchSchema } from '../api/email-types.js';
import { pushSettingsPatchSchema } from '../api/push-types.js';
import { forecastSettingsSchema } from '../api/forecast-types.js';
import { analyticsEndpoints } from '../api/v15-analytics.js';
import {
  settingSectionSchema,
  settingValueSchema,
  type SettingField,
  type SettingSection,
} from '../api/settings-schema-types.js';
import { UI_LOCALES, uiTextSchema } from '../lib/ui-locale.js';
import { operationId } from '../api/documentation-types.js';
import { defaultPushCategories } from './push/policy.js';

const object = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);
const record = (value: unknown) => z.record(z.string(), z.unknown()).parse(value);
const entry = z.object({ label: uiTextSchema, help: uiTextSchema }).strict();
const copy = z
  .object({
    version: z.literal(1),
    sections: z.record(z.string(), entry),
    fields: z.record(z.string(), entry),
    aliases: z.record(z.string(), z.string()),
    values: z.record(z.string(), uiTextSchema),
  })
  .strict()
  .parse(copyInput);
type Node = Record<string, unknown>;
type Definition = {
  id: string;
  scope: 'user' | 'device';
  schema: Node;
  defaults: unknown;
  prefix: string;
  copyPrefix: string;
  read: string;
  write: string;
  valuePath?: string;
  capability: string | null;
};
const json = (schema: z.ZodType) => record(z.toJSONSchema(schema, { target: 'draft-2020-12' }));
function fieldCopy(path: string) {
  const found = copy.fields[copy.aliases[path] ?? path];
  if (!found) throw new Error('Missing settings description: ' + path);
  return found;
}
function branches(node: Node): Node[] {
  const alternatives = node.anyOf ?? node.oneOf;
  return Array.isArray(alternatives) ? alternatives.filter(object).flatMap(branches) : [node];
}
function choices(node: Node): unknown[] | null {
  const options = branches(node).filter((branch) => branch.type !== 'null');
  if (
    !options.length ||
    options.some((branch) => !Array.isArray(branch.enum) && !('const' in branch))
  )
    return null;
  return options.flatMap((branch) => (Array.isArray(branch.enum) ? branch.enum : [branch.const]));
}
function labels(values: unknown[] | null): SettingField['valueLabels'] {
  return (values ?? []).map((value) => {
    const validated = settingValueSchema.parse(value);
    if (typeof value === 'number')
      return {
        value: validated,
        label: uiTextSchema.parse(
          Object.fromEntries(
            UI_LOCALES.map((locale) => [locale, new Intl.NumberFormat(locale).format(value)]),
          ),
        ),
      };
    const text = copy.values[String(value)];
    if (!text) throw new Error('Missing settings choice label: ' + String(value));
    return { value: validated, label: text };
  });
}
function annotated(node: Node, path: string): Node {
  const result = structuredClone(node);
  const text = copy.fields[copy.aliases[path] ?? path];
  if (text) Object.assign(result, { 'x-hommik-label': text.label, 'x-hommik-help': text.help });
  const values = choices(node);
  if (values) result['x-hommik-value-labels'] = labels(values);
  if (object(result.properties))
    for (const [key, child] of Object.entries(result.properties))
      if (object(child)) result.properties[key] = annotated(child, path + '.' + key);
  if (object(result.items)) result.items = annotated(result.items, path + '[]');
  return result;
}
const option = (
  path: string,
  itemsPath: string,
  valueField: string,
  labelField: string,
  searchParam: string | null = null,
  filters: { field: string; valueFrom: string }[] = [],
): SettingField['options'] => ({
  path,
  operationId: operationId('GET', path.split('?')[0]!),
  valueField,
  labelField,
  mediaType: 'application/vnd.hommik.v2+json',
  itemsPath,
  searchParam,
  filters,
  unique: true,
});
const optionBindings: Record<string, SettingField['options']> = {
  'location.cityId': option('/api/v1/cities', '/data/items', 'id', 'name'),
  'features.enabled': option('/api/v1/catalog/features', '/data/items', 'id', 'localized.name'),
  'features.hidden': option('/api/v1/catalog/features', '/data/items', 'id', 'localized.name'),
  'news.sources': option('/api/v1/news/sources', '/data/items', 'id', 'name'),
  'news.mutedSources': option('/api/v1/news/sources', '/data/items', 'id', 'name'),
  'news.categories': option(
    '/api/v1/catalog/news?collection=categories',
    '/data/categories/items',
    'id',
    'localized.name',
  ),
  'news.mutedCategories': option(
    '/api/v1/catalog/news?collection=categories',
    '/data/categories/items',
    'id',
    'localized.name',
  ),
  'energy.operator': option(
    '/api/v1/electricity/tariffs?collection=networks',
    '/data/networks/items',
    'operator',
    'operatorName',
  ),
  'energy.package': option(
    '/api/v1/electricity/tariffs?collection=networks',
    '/data/networks/items',
    'package',
    'packageName',
    null,
    [{ field: 'operator', valueFrom: 'energy.operator' }],
  ),
  'markets.watchlist': option('/api/v1/markets/search', '/data/items', 'symbol', 'name', 'q'),
  'markets.presets': option(
    '/api/v1/catalog/markets/presets',
    '/data/items',
    'id',
    'localized.name',
  ),
  'map.layers': option(
    '/api/v1/catalog/map?collection=layers',
    '/data/layers/items',
    'id',
    'localized.name',
  ),
  'map.regionsOfInterest': option('/api/v1/presets', '/data/items', 'id', 'localized.name'),
  'transport.favouriteStops': option('/api/v1/transport/stops', '/data/items', 'id', 'name', 'q'),
};
const units: Record<string, string> = {
  'location.lat': '°',
  'location.lon': '°',
  'news.regionBalance': '%',
  'energy.fuseAmps': 'A',
  'energy.sellerMarginCentsKwh': 'c/kWh',
  'energy.fixedPriceCentsKwh': 'c/kWh',
  'energy.monthlyConsumptionKwh': 'kWh',
  'notifications.electricityBelowCents': 'c/kWh',
  'notifications.electricityAboveCents': 'c/kWh',
  'forecast.minChangeCentsKwh': 'c/kWh',
  'forecast.minChangePercent': '%',
  'device.rotationDegrees': '°',
  'device.screenSize.widthPx': 'px',
  'device.screenSize.heightPx': 'px',
  'device.screenSize.diagonalInch': 'in',
  'device.idleReturnSec': 's',
  'device.nightMode.brightness': '%',
  'device.dayBrightness': '%',
};
function dependencies(path: string): SettingField['dependsOn'] {
  if (path === 'energy.fixedPriceCentsKwh') return [{ path: 'energy.contract', equals: 'fixed' }];
  if (path.startsWith('forecast.') && path !== 'forecast.notifyChanges')
    return [{ path: 'notifyChanges', equals: true }];
  if (path.startsWith('device.nightMode.') && path !== 'device.nightMode.enabled')
    return [{ path: 'nightMode.enabled', equals: true }];
  return [];
}
function collect(
  node: Node,
  value: unknown,
  path: string,
  copyPath: string,
  capability: string | null,
): SettingField[] {
  if (object(node.properties))
    return Object.entries(node.properties).flatMap(([key, child]) =>
      collect(
        record(child),
        object(value) ? value[key] : undefined,
        path ? path + '.' + key : key,
        copyPath ? copyPath + '.' + key : key,
        capability,
      ),
    );
  if (value === undefined) throw new Error('Missing settings default: ' + copyPath);
  const variants = branches(node),
    concrete = variants.find((branch) => branch.type !== 'null') ?? node;
  const allowed = choices(object(node.items) ? node.items : node);
  const kind = typeof concrete.type === 'string' ? concrete.type : typeof value;
  const type = z.enum(['string', 'number', 'integer', 'boolean', 'array', 'object']).parse(kind);
  const number = (key: string) => (typeof concrete[key] === 'number' ? concrete[key] : null);
  return [
    {
      path,
      ...fieldCopy(copyPath),
      type,
      nullable: variants.some((branch) => branch.type === 'null'),
      default: settingValueSchema.parse(value),
      allowedValues: allowed?.map((value) => settingValueSchema.parse(value)) ?? null,
      valueLabels: labels(allowed),
      minimum: number('minimum'),
      maximum: number('maximum'),
      maxLength: number('maxLength'),
      maxItems: number('maxItems'),
      pattern: typeof concrete.pattern === 'string' ? concrete.pattern : null,
      unit: units[copyPath] ?? null,
      capability,
      sensitive:
        copyPath === 'location.homeAddress' ||
        copyPath === 'location.addressStorageConsent' ||
        copyPath === 'location.useGeolocation' ||
        copyPath === 'readingHistoryEnabled' ||
        copyPath.endsWith('analytics.enabled') ||
        copyPath.startsWith('email.categories.') ||
        copyPath.startsWith('push.categories.') ||
        copyPath === 'notifications.emailEnabled' ||
        copyPath === 'notifications.digest.enabled' ||
        copyPath === 'forecast.notifyChanges',
      dependsOn: dependencies(copyPath),
      options: optionBindings[copyPath] ?? null,
      inputSchema: annotated(node, copyPath),
    },
  ];
}
function databaseDefault(model: string, field: string): unknown {
  const definition = Prisma.dmmf.datamodel.models
    .find((row) => row.name === model)
    ?.fields.find((row) => row.name === field);
  if (!definition?.hasDefaultValue)
    throw new Error('Missing schema default: ' + model + '.' + field);
  return definition.default;
}
export function settingsDefinitions(defaults: PreferencesDocument): SettingSection[] {
  const p = preferencesDocumentSchema.parse(defaults),
    root = json(preferencesDocumentSchema),
    properties = record(root.properties);
  const definitions: Definition[] = [];
  const capabilities: Record<string, string> = {
    news: 'data.news',
    energy: 'data.electricity',
    markets: 'data.markets',
    transport: 'data.transport',
  };
  for (const id of [
    'location',
    'features',
    'news',
    'energy',
    'markets',
    'map',
    'transport',
    'notifications',
    'display',
  ] as const)
    definitions.push({
      id,
      scope: 'user',
      schema: record(properties[id]),
      defaults: p[id],
      prefix: id,
      copyPrefix: id,
      read: '/me/preferences',
      write: '/me/preferences',
      capability: capabilities[id] ?? null,
    });
  definitions.push({
    id: 'privacy',
    scope: 'user',
    schema: record(properties.readingHistoryEnabled),
    defaults: p.readingHistoryEnabled,
    prefix: 'readingHistoryEnabled',
    copyPrefix: 'readingHistoryEnabled',
    read: '/me/preferences',
    write: '/me/preferences',
    capability: null,
  });
  const analyticsBody = analyticsEndpoints.find(
    (row) => row.method === 'put' && row.path === '/me/analytics-settings',
  )?.body;
  if (!analyticsBody) throw new Error('Missing analytics settings contract');
  const analytics = { enabled: databaseDefault('AnalyticsConsent', 'enabled') };
  definitions.push(
    {
      id: 'email',
      scope: 'user',
      schema: json(emailSettingsPatchSchema),
      defaults: {
        categories: {
          digest: p.digestEmailEnabled,
          alerts: p.notifications.emailEnabled,
          invites: databaseDefault('EmailPreference', 'invites'),
          weeklyRecap: databaseDefault('EmailPreference', 'weeklyRecap'),
        },
      },
      prefix: '',
      copyPrefix: 'email',
      read: '/me/email-settings',
      write: '/me/email-settings',
      capability: 'integration.email',
    },
    {
      id: 'push',
      scope: 'user',
      schema: json(pushSettingsPatchSchema),
      defaults: { categories: defaultPushCategories(), quietHours: p.notifications.quietHours },
      prefix: '',
      copyPrefix: 'push',
      read: '/me/push-settings',
      write: '/me/push-settings',
      capability: 'integration.web-push',
    },
    {
      id: 'analytics',
      scope: 'user',
      schema: json(analyticsBody),
      defaults: analytics,
      prefix: '',
      copyPrefix: 'analytics',
      read: '/me/analytics-settings',
      write: '/me/analytics-settings',
      capability: 'data.analytics',
    },
    {
      id: 'forecast',
      scope: 'user',
      schema: json(forecastSettingsSchema),
      defaults: Object.fromEntries(
        Object.keys(forecastSettingsSchema.shape).map((key) => [
          key,
          databaseDefault('ForecastSettings', key),
        ]),
      ),
      prefix: '',
      copyPrefix: 'forecast',
      read: '/me/forecast-settings',
      write: '/me/forecast-settings',
      valuePath: '/settings',
      capability: 'integration.forecast',
    },
    {
      id: 'device-display',
      scope: 'device',
      schema: json(displaySettingsSchema.omit({ revision: true, updatedAt: true })),
      defaults: defaultDisplaySettings(),
      prefix: '',
      copyPrefix: 'device',
      read: '/devices/{id}/display-settings',
      write: '/devices/{id}/display-settings',
      capability: null,
    },
    {
      id: 'device-analytics',
      scope: 'device',
      schema: json(analyticsBody),
      defaults: analytics,
      prefix: '',
      copyPrefix: 'device-analytics',
      read: '/me/analytics-settings',
      write: '/me/analytics-settings',
      capability: 'data.analytics',
    },
  );
  return definitions
    .map((definition) => {
      const text = copy.sections[definition.id];
      if (!text) throw new Error('Missing settings section: ' + definition.id);
      const read = '/api/v1' + definition.read,
        write = '/api/v1' + definition.write;
      return settingSectionSchema.parse({
        id: definition.id,
        scope: definition.scope,
        title: text.label,
        help: text.help,
        capability: definition.capability,
        read: {
          method: 'GET',
          path: read,
          operationId: operationId('GET', read),
          mediaType: 'application/json',
          valuePath: definition.valuePath ?? '',
        },
        write: {
          method: 'PUT',
          path: write,
          operationId: operationId('PUT', write),
          mediaType: 'application/json',
        },
        fields: collect(
          definition.schema,
          definition.defaults,
          definition.prefix,
          definition.copyPrefix,
          definition.capability,
        ),
      });
    })
    .sort((a, b) => a.id.localeCompare(b.id, 'en'));
}
