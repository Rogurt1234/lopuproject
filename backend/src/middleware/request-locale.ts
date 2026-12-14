import { randomUUID } from 'node:crypto';
import type { RequestHandler } from 'express';
import { z } from 'zod';
import type { Endpoint } from '../api/schemas.js';
import { compileEndpointMatcher } from '../api/endpoint-matcher.js';
import { wantsCanonical } from '../api/conventions/negotiation.js';
import { requestContext } from '../lib/request-context.js';
import { requestUiLocale, uiLocaleSchema } from '../lib/ui-locale.js';
import { timezoneSchema, ZONE } from '../lib/time.js';
import { AppError } from '../lib/errors.js';

const savedFormat = z.object({ location: z.object({ timezone: timezoneSchema }) });

export function requestLocale(endpoints: Endpoint[]): RequestHandler {
  const match = compileEndpointMatcher(endpoints);
  return (req, res, next) => {
    if (!wantsCanonical(req)) return next();
    const query = { ...req.query };
    const pathLocale = uiLocaleSchema.safeParse(/^\/i18n\/([^/]+)$/.exec(req.path)?.[1]).data;
    const selectedLocale = query.lang === undefined ? undefined : uiLocaleSchema.parse(query.lang);
    if (pathLocale && selectedLocale && pathLocale !== selectedLocale)
      throw new AppError(400, 'VALIDATION_ERROR', 'The interface languages must match.');
    const locale = pathLocale ?? selectedLocale ?? requestUiLocale(req, res);
    const saved = savedFormat.safeParse(res.locals.formatDocument).data;
    const timezone =
      query.tz === undefined ? (saved?.location.timezone ?? ZONE) : timezoneSchema.parse(query.tz);
    const endpoint = match(req.method, req.path);
    delete query.lang;
    delete query.tz;
    if (query.contentLanguage !== undefined) {
      const schema = endpoint?.query instanceof z.ZodObject ? endpoint.query.shape.lang : undefined;
      if (!schema)
        throw new AppError(400, 'VALIDATION_ERROR', 'Content language is unavailable here.');
      schema.parse(query.contentLanguage);
      query.lang = query.contentLanguage;
      delete query.contentLanguage;
    }
    const question = req.url.indexOf('?');
    if (question >= 0) {
      const params = new URLSearchParams(req.url.slice(question + 1));
      for (const key of ['tz', 'lang', 'contentLanguage']) params.delete(key);
      if (typeof query.lang === 'string') params.set('lang', query.lang);
      const search = params.toString();
      req.url = req.url.slice(0, question) + (search ? '?' + search : '');
    }
    Object.defineProperty(req, 'query', { configurable: true, value: query });
    const context = requestContext.getStore() ?? { requestId: randomUUID() };
    requestContext.run({ ...context, locale, calendar: { timezone } }, next);
  };
}
