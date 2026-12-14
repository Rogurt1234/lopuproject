import { i18nBundleSchema, i18nCoverageSchema } from '../api/i18n-types.js';
import { uiCatalogueMessages } from '../lib/localization.js';
import { interfaceCatalogueReport } from '../lib/i18n-catalogue.js';
import type { UiLocale } from '../lib/ui-locale.js';
let cached: ReturnType<typeof load> | undefined;
function load() {
  const report = interfaceCatalogueReport();
  if (!report.complete || !('locales' in report)) throw new Error('Incomplete interface catalogue');
  return {
    bundles: report.bundles,
    bundleVersion: report.bundleVersion,
    coverage: i18nCoverageSchema.parse({
      complete: report.complete,
      totalKeys: report.totalKeys,
      locales: report.locales,
    }),
    observedAt: new Date().toISOString(),
  };
}
export function interfaceBundle(language: UiLocale) {
  cached ??= load();
  return i18nBundleSchema.parse({
    language,
    messages: uiCatalogueMessages(language),
    bundleVersion: cached.bundleVersion,
    bundles: cached.bundles,
    coverage: cached.coverage,
    updatedAt: cached.observedAt,
    stale: false,
    source: {
      id: 'hommik:i18n',
      type: 'derived',
      observedAt: cached.observedAt,
    },
  });
}
