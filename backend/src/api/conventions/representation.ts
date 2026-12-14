import type { Request, Response } from 'express';
import { z } from 'zod';
import type { Endpoint } from '../schemas.js';
import { monetaryModel } from './money.js';
import { nativePageModel } from './pages.js';
import { cataloguePageModel } from './catalogues.js';
import { historyPageModel } from './histories.js';
import { viewPageModel } from './views.js';
import { typedSectionModel } from './sections.js';
import { previewSampleModel } from './preview.js';
import { catalogueSampleModel } from './catalogue-samples.js';
import { embeddedSceneModel } from './embedded.js';
export { CANONICAL_JSON, wantsCanonical } from './negotiation.js';
import { serverErrorCodeSchema, apiErrorCatalog } from './error-catalog.js';
import { requestUiLocale, uiLocaleSchema } from '../../lib/ui-locale.js';
import { requestContext } from '../../lib/request-context.js';
import { localeModel } from './locale.js';
import { dataLabelModel } from './data-labels.js';
import { calendarZone, timezoneSchema } from '../../lib/time.js';

export const canonicalErrorSchema = z
  .object({
    error: z
      .object({
        code: serverErrorCodeSchema,
        message: z.string(),
        details: z.array(z.object({ path: z.string(), code: z.string() }).strict()).optional(),
        retryAfter: z.number().nonnegative().optional(),
      })
      .strict(),
  })
  .strict();
const instant = z.iso.datetime({ offset: true });
const metadata = {
  updatedAt: instant,
  stale: z.boolean(),
  locale: uiLocaleSchema,
  timezone: timezoneSchema,
  source: z
    .object({ id: z.string(), type: z.literal('derived'), observedAt: instant.nullable() })
    .strict(),
};
export function supportsCanonical(endpoint: Endpoint) {
  return Boolean(
    endpoint.response &&
      !endpoint.binary &&
      !endpoint.stream &&
      !['/health', '/me/export'].includes(endpoint.path),
  );
}
const models = new WeakMap<Endpoint, ReturnType<typeof createModel>>();
function createModel(endpoint: Endpoint) {
  if (!endpoint.response || !supportsCanonical(endpoint))
    throw new Error('No canonical response for ' + endpoint.path);
  const monetary = monetaryModel(
    endpoint.method.toUpperCase() + ' ' + endpoint.path,
    endpoint.response,
  );
  const operation = endpoint.method.toUpperCase() + ' ' + endpoint.path;
  const page = viewPageModel(
    operation,
    historyPageModel(
      operation,
      cataloguePageModel(
        operation,
        nativePageModel(
          operation,
          catalogueSampleModel(operation, previewSampleModel(operation, monetary)),
        ),
      ),
    ),
  );
  const resolve = (child: Endpoint) => {
    const model = canonicalModel(child);
    return { schema: model.schema.shape.data, convert: model.convert };
  };
  const aggregate = dataLabelModel(
    operation,
    localeModel(
      operation,
      embeddedSceneModel(operation, typedSectionModel(operation, page, resolve), resolve),
    ),
  );
  return {
    schema: z.object({ data: aggregate.schema, ...metadata }).strict(),
    convert: aggregate.convert,
  };
}
export function canonicalModel(endpoint: Endpoint) {
  let model = models.get(endpoint);
  if (!model) {
    model = createModel(endpoint);
    models.set(endpoint, model);
  }
  return model;
}
const object = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);
export function canonicalResponse(
  endpoint: Endpoint,
  validated: unknown,
  req: Request,
  res: Response,
) {
  const native = object(validated) ? validated : {},
    model = canonicalModel(endpoint),
    locale = requestUiLocale(req, res);
  return model.schema.parse({
    data: requestContext.run(
      { requestId: 'canonical-representation', ...requestContext.getStore(), locale },
      () => model.convert(validated),
    ),
    updatedAt: instant.safeParse(native.updatedAt).success
      ? native.updatedAt
      : new Date().toISOString(),
    stale: native.stale === true,
    locale,
    timezone: calendarZone(),
    source: {
      id: 'hommik:' + endpoint.path.split('/')[1],
      type: 'derived',
      observedAt: instant.safeParse(native.observedAt).success ? native.observedAt : null,
    },
  });
}
export function canonicalError(body: unknown, res: Response): unknown {
  const parsed = canonicalErrorSchema.safeParse(body);
  if (
    !parsed.success ||
    !apiErrorCatalog[parsed.data.error.code].httpStatuses.includes(res.statusCode)
  ) {
    res.status(500);
    return {
      error: { code: 'RESPONSE_SCHEMA_ERROR', message: 'Unexpected response from the server.' },
    };
  }
  const seconds = Number(res.get('retry-after'));
  if (res.get('retry-after') && Number.isFinite(seconds) && seconds >= 0)
    parsed.data.error.retryAfter = seconds;
  return parsed.data;
}
