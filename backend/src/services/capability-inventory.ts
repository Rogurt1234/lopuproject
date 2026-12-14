import type { FlagDecision } from '../api/feature-types.js';
import {
  capabilityRequirementsSchema,
  type Capability,
  type CapabilityContext,
  type CapabilityReasonCode,
} from '../api/capability-types.js';
import { capabilityPolicy } from '../lib/capability-text.js';
import { dataLabel } from '../lib/ui-data.js';
import { UI_LOCALES, uiTextSchema, type UiLocale } from '../lib/ui-locale.js';
import { flagCatalog } from './admin/flag-catalog.js';

const defaults = {
  auth: 'none',
  organization: false,
  regions: null,
  allOf: [],
  anyOf: [],
  connection: null,
  hardware: null,
  clientCheck: null,
} as const;
const definitions = [
  ...flagCatalog().keys.map((entry) => ({
    id: entry.key,
    flag: true,
    implemented: true,
    name: uiTextSchema.parse(
      Object.fromEntries(UI_LOCALES.map((locale) => [locale, dataLabel(entry.name_en, locale)])),
    ),
    requires: capabilityRequirementsSchema.parse({
      ...defaults,
      ...capabilityPolicy.requirements[entry.key],
    }),
  })),
  ...capabilityPolicy.extras.map((entry) => ({
    ...entry,
    flag: false,
    requires: capabilityRequirementsSchema.parse({ ...defaults, ...entry.requires }),
  })),
].sort((a, b) => a.id.localeCompare(b.id, 'en'));
const byId = new Map(definitions.map((entry) => [entry.id, entry]));
if (byId.size !== definitions.length) throw new Error('Duplicate capability id');
for (const id of Object.keys(capabilityPolicy.requirements))
  if (!byId.has(id)) throw new Error('Unknown capability policy: ' + id);
for (const entry of definitions)
  for (const id of [...entry.requires.allOf, ...entry.requires.anyOf])
    if (!byId.has(id)) throw new Error('Unknown capability dependency: ' + id);

export type CapabilityFacts = {
  flags: FlagDecision[];
  context: CapabilityContext;
  locale: UiLocale;
  role?: string;
  homeReady: boolean;
  licensedMarkets: boolean;
  marketEntitlement: string | null;
  missingConfiguration: Map<string, string[]>;
};
export function capabilityInventory(facts: CapabilityFacts): Capability[] {
  const flags = new Map(facts.flags.map((flag) => [flag.key, flag]));
  const resolved = new Map<string, Capability>(),
    resolving = new Set<string>();
  function resolve(id: string): Capability {
    const previous = resolved.get(id);
    if (previous) return previous;
    if (resolving.has(id)) throw new Error('Cyclic capability policy: ' + id);
    resolving.add(id);
    const definition = byId.get(id);
    if (!definition) throw new Error('Missing capability definition: ' + id);
    const requires = structuredClone(definition.requires),
      reasons: Capability['reasons'] = [];
    const add = (code: CapabilityReasonCode, missing: string[] = []) => {
      if (!reasons.some((reason) => reason.code === code))
        reasons.push({ code, message: capabilityPolicy.reasons[code], missing });
    };
    const flag = definition.flag
      ? (flags.get(id) ?? {
          key: id,
          enabled: false,
          available: false,
          reason: 'FLAGS_UNAVAILABLE' as const,
          matchedScope: null,
          revision: null,
        })
      : null;
    if (!definition.implemented) add('NOT_IMPLEMENTED');
    if (!definition.flag) {
      const missing = facts.missingConfiguration.get(id) ?? [];
      if (missing.length)
        add(
          missing.some((key) => key.endsWith('_ENABLED'))
            ? 'FEATURE_DISABLED'
            : missing.some((key) => key.endsWith('_KEY'))
              ? 'MISSING_KEY'
              : 'CONFIGURATION_REQUIRED',
          missing,
        );
    }
    if (flag && !flag.available) {
      const missing = facts.missingConfiguration.get(id) ?? [];
      const code =
        flag.reason === 'CONFIGURATION_REQUIRED'
          ? missing.some((key) => /(?:_KEY|_TOKEN|_SECRET)$/.test(key))
            ? 'MISSING_KEY'
            : 'CONFIGURATION_REQUIRED'
          : flag.reason === 'UNKNOWN_FEATURE' || !flag.reason
            ? 'FLAGS_UNAVAILABLE'
            : flag.reason;
      add(code, missing);
    }
    if (requires.auth === 'user' && facts.context.kind !== 'user') add('SIGN_IN_REQUIRED');
    if (requires.auth === 'admin' && (facts.context.kind !== 'user' || facts.role !== 'admin'))
      add('ADMIN_REQUIRED');
    if (['device', 'paired-device'].includes(requires.auth) && !facts.context.deviceId)
      add('DEVICE_REQUIRED');
    if (requires.auth === 'paired-device' && facts.context.paired !== true) add('PAIRING_REQUIRED');
    if (requires.organization && !facts.context.orgId) add('ORGANIZATION_REQUIRED');
    if (requires.regions && !requires.regions.includes(facts.context.region))
      add('REGION_UNSUPPORTED', requires.regions);
    if (requires.connection === 'home' && !facts.homeReady) add('CONNECTION_REQUIRED');
    if (requires.hardware) add('HARDWARE_UNKNOWN', [requires.hardware]);
    if (id === 'markets.global') {
      requires.anyOf = facts.licensedMarkets
        ? ['integration.twelve-data']
        : ['integration.finnhub', 'integration.alpha-vantage'];
      if (facts.marketEntitlement)
        add(
          facts.marketEntitlement === 'MARKET_KEY_REQUIRED' ? 'MISSING_KEY' : 'LICENSE_REQUIRED',
          ['integration.twelve-data'],
        );
    }
    const allMissing = requires.allOf.filter((dependency) => !resolve(dependency).available);
    const anyMissing =
      requires.anyOf.length && !requires.anyOf.some((dependency) => resolve(dependency).available)
        ? requires.anyOf
        : [];
    if (allMissing.length || anyMissing.length)
      add('DEPENDENCY_UNAVAILABLE', [...allMissing, ...anyMissing]);
    const result: Capability = {
      id,
      name: definition.name,
      available: reasons.length === 0,
      reasons,
      flag,
      requires,
      localized: {
        name: definition.name[facts.locale],
        reason: reasons[0]?.message[facts.locale] ?? null,
      },
    };
    resolving.delete(id);
    resolved.set(id, result);
    return result;
  }
  return definitions.map((entry) => resolve(entry.id));
}
