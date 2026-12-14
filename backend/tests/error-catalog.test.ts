import { expect, it } from 'vitest';
import { collectApiErrors, type ErrorEntry } from '../scripts/api-error-inventory.js';
import { apiErrorCatalog, serverErrorCodeSchema } from '../src/api/conventions/error-catalog.js';
import { canonicalErrorSchema } from '../src/api/conventions/representation.js';
import { openApiDocument } from '../src/api/schemas.js';
import express from 'express';
import request from 'supertest';
import { canonicalError } from '../src/api/conventions/representation.js';
function collect(source: string, file = 'src/example.ts') {
  const values = new Map<string, ErrorEntry>();
  collectApiErrors(source, file, values);
  return values;
}
it('distinguishes HTTP errors from currency objects and log markers', () => {
  const values = collect(
    "const quote={code:'USD',rate:1.2};logger.warn({code:'STREAM_INTERRUPTED'});new AppError(403,'ACCESS_FAILED','Access failed.');res.json({error:{code:'ACCESS_FAILED',message:'Access failed.'}});",
  );
  expect([...values.keys()]).toEqual(['ACCESS_FAILED']);
  expect([...values.get('ACCESS_FAILED')!.statuses]).toEqual([403]);
});
it('correlates conditional status/code branches instead of guessing 500', () => {
  const values = collect(
    "throw new AppError(ready?404:503,ready?'FRAME_NOT_FOUND':'RADAR_UNAVAILABLE','Unavailable.');",
  );
  expect([...values.get('FRAME_NOT_FOUND')!.statuses]).toEqual([404]);
  expect([...values.get('RADAR_UNAVAILABLE')!.statuses]).toEqual([503]);
});
it('records all statuses used by a single code', () => {
  const values = collect(
    "throw new AppError(limited?429:503,'PROVIDER_UNAVAILABLE','Unavailable.');",
  );
  expect([...values.get('PROVIDER_UNAVAILABLE')!.statuses].sort()).toEqual([429, 503]);
});
it('detects finite entitlement factory codes and refuses unreviewed dynamic emitters', () => {
  const values = collect(
    "function marketEntitlementError(){return ready?'MARKET_NEW_REQUIRED':null;} const code=marketEntitlementError();throw new AppError(503,code,'Missing entitlement.');",
    'src/services/market-policy.ts',
  );
  expect(values.has('MARKET_NEW_REQUIRED')).toBe(true);
  expect(() => collect("throw new AppError(503,providerCode,'Unavailable.');")).toThrow(
    'Review dynamic HTTP codes',
  );
  expect(() =>
    collect("throw new AppError(503,ready?'KNOWN_CODE':providerCode,'Unavailable.');"),
  ).toThrow('Review dynamic HTTP codes');
  expect(() => collect("throw new AppError(providerStatus,'KNOWN_CODE','Unavailable.');")).toThrow(
    'Review dynamic HTTP status',
  );
});
it('reads the calendar code whitelist without treating unrelated uppercase values as errors', () => {
  const values = collect(
    "const zones=['UTC'];const allowed=['CALENDAR_TOO_COMPLEX','CALENDAR_TIMEZONE_UNSUPPORTED'].includes(error.data.code);throw new AppError(502,code,'Invalid calendar.');",
    'src/services/calendars/ics.ts',
  );
  expect([...values.keys()].sort()).toEqual(
    ['CALENDAR_SOURCE_INVALID', 'CALENDAR_TIMEZONE_UNSUPPORTED', 'CALENDAR_TOO_COMPLEX'].sort(),
  );
  expect(values.has('UTC')).toBe(false);
});
it('publishes the complete reviewed catalogue and validates canonical error codes', () => {
  const document = openApiDocument();
  expect(document['x-hommik-errors']).toEqual(apiErrorCatalog);
  expect(Object.keys(apiErrorCatalog)).toHaveLength(258);
  expect(serverErrorCodeSchema.safeParse('SESSION_EXPIRED').success).toBe(false);
  for (const entry of Object.values(apiErrorCatalog)) {
    expect(entry.meaning.length).toBeGreaterThan(0);
    expect(entry.httpStatuses.length).toBeGreaterThan(0);
  }
  expect(serverErrorCodeSchema.safeParse('MARKET_KEY_REQUIRED').success).toBe(true);
  expect(serverErrorCodeSchema.safeParse('USD').success).toBe(false);
  expect(
    canonicalErrorSchema.safeParse({ error: { code: 'UNREVIEWED_CODE', message: 'Unknown.' } })
      .success,
  ).toBe(false);
  expect(apiErrorCatalog.FRAME_NOT_FOUND.httpStatuses).toEqual([404]);
  expect(apiErrorCatalog.RADAR_UNAVAILABLE.httpStatuses).toEqual([503]);
});
it('keeps every published canonical error example consistent with its status and catalogue', () => {
  const document = openApiDocument();
  for (const methods of Object.values(document.paths))
    for (const raw of Object.values(methods)) {
      const operation = raw as {
        responses: Record<string, { content?: Record<string, { example?: unknown }> }>;
      };
      for (const [status, response] of Object.entries(operation.responses)) {
        const body = response.content?.['application/vnd.hommik.v2+json']?.example;
        if (body && Number(status) >= 400) {
          const parsed = canonicalErrorSchema.parse(body);
          expect(
            apiErrorCatalog[parsed.error.code].httpStatuses,
            parsed.error.code + ' ' + status,
          ).toContain(Number(status));
        }
      }
    }
});
it('replaces undocumented status/code pairs with a safe contract error', async () => {
  const app = express();
  app.get('/failure', (_req, res) => {
    res.status(401);
    res.json(
      canonicalError(
        { error: { code: 'UPSTREAM_UNAVAILABLE', message: 'Private provider response.' } },
        res,
      ),
    );
  });
  const response = await request(app).get('/failure');
  expect(response.status).toBe(500);
  expect(response.body.error.code).toBe('RESPONSE_SCHEMA_ERROR');
  expect(response.text).not.toContain('Private provider response.');
});
