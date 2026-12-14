import { z } from 'zod';
import type { Model } from './pages.js';
import { requestContext } from '../../lib/request-context.js';
import { uiLocaleSchema } from '../../lib/ui-locale.js';
import { uiCatalogueMessages, uiErrorText } from '../../lib/localization.js';

const aggregates = new Set([
  'GET /screen',
  'GET /dashboard',
  'GET /me/digest/today',
  'GET /countries/:iso2',
  'POST /onboarding/preview',
  'GET /catalog/features',
]);
const object = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);
function sectionMessages(value: Record<string, unknown>) {
  const locale = requestContext.getStore()?.locale ?? 'et';
  if (!object(value.sections)) return value;
  return {
    ...value,
    sections: Object.fromEntries(
      Object.entries(value.sections).map(([key, section]) => {
        if (
          !object(section) ||
          !['error', 'unavailable'].includes(String(section.status)) ||
          !object(section.error) ||
          typeof section.error.code !== 'string' ||
          typeof section.error.message !== 'string'
        )
          return [key, section];
        return [
          key,
          {
            ...section,
            error: {
              ...section.error,
              message: uiErrorText(section.error.code, section.error.message, locale),
            },
          },
        ];
      }),
    ),
  };
}
export function localeModel(operation: string, base: Model): Model {
  const catalogue = operation === 'GET /catalog/i18n';
  if (!aggregates.has(operation) && operation !== 'GET /devices/:id/feed' && !catalogue)
    return base;
  if (catalogue && !(base.schema instanceof z.ZodObject))
    throw new Error('Invalid interface catalogue schema');
  return {
    schema:
      catalogue && base.schema instanceof z.ZodObject
        ? base.schema.extend({ language: uiLocaleSchema })
        : base.schema,
    convert(validated) {
      const value = base.convert(validated);
      if (!object(value)) throw new Error('Invalid localized response');
      if (catalogue) {
        const locale = requestContext.getStore()?.locale ?? 'et';
        return { ...value, language: locale, messages: uiCatalogueMessages(locale) };
      }
      if (aggregates.has(operation)) return sectionMessages(value);
      return {
        ...value,
        scenes: Array.isArray(value.scenes)
          ? value.scenes.map((scene) =>
              object(scene) && scene.type === 'digest' && object(scene.data)
                ? { ...scene, data: sectionMessages(scene.data) }
                : scene,
            )
          : value.scenes,
      };
    },
  };
}
