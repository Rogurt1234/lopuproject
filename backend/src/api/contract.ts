import type { RequestHandler } from 'express';
import { z } from 'zod';
import type { Endpoint } from './schemas.js';
import { logger } from '../logger.js';
import { errorResponseSchema } from './error-types.js';
import { CursorInputError } from '../lib/cursor-error.js';
import { compileEndpointMatcher } from './endpoint-matcher.js';
import { parseCanonicalInput } from './conventions/inputs.js';
import {
  canonicalErrorSchema,
  canonicalResponse,
  CANONICAL_JSON,
  supportsCanonical,
  wantsCanonical,
} from './conventions/representation.js';
const localizedReads = new Set([
  '/baltic/interconnectors',
  '/catalog/features',
  '/markets',
  '/markets/:symbol',
  '/markets/search',
  '/signals/central-banks',
  '/signals/commodities',
  '/transport/airport',
]);
export function createContractMiddleware(endpoints: Endpoint[]): RequestHandler {
  const empty = z.object({}).strict();
  const match = compileEndpointMatcher(endpoints);
  return (req, res, next) => {
    const endpoint = match(req.method, req.path);
    if (!endpoint) {
      next();
      return;
    }
    res.locals.routeName = endpoint.method.toUpperCase() + ' ' + endpoint.path;
    const canonical = supportsCanonical(endpoint) && wantsCanonical(req);
    if (supportsCanonical(endpoint)) res.vary('Accept');
    if (canonical || (endpoint.method === 'get' && localizedReads.has(endpoint.path)))
      res.vary('Accept-Language');
    (endpoint.query ?? empty).parse(req.query);
    parseCanonicalInput(endpoint, req);
    if (endpoint.body) endpoint.body.parse(req.body);
    endpoint.headers?.parse(req.headers);
    const json = res.json.bind(res);
    res.json = (body: unknown) => {
      if (res.writableEnded) return res;
      const schema =
        res.statusCode >= 400
          ? wantsCanonical(req)
            ? canonicalErrorSchema
            : errorResponseSchema
          : endpoint.response;
      if (schema) {
        const parsed = schema.safeParse(body);
        if (!parsed.success) {
          logger.error(
            { path: req.path, issues: parsed.error.issues },
            'Response contract violation',
          );
          res.status(500);
          return json({
            error: {
              code: 'RESPONSE_SCHEMA_ERROR',
              message: 'Unexpected response from the server.',
            },
          });
        }
        if (res.statusCode < 400) {
          try {
            let converted: unknown = parsed.data;
            if (canonical) {
              converted = canonicalResponse(endpoint, parsed.data, req, res);
              res.type(CANONICAL_JSON);
            }

            return json(converted);
          } catch (error) {
            if (error instanceof CursorInputError) {
              res.status(error.status).type(CANONICAL_JSON);
              return json({ error: { code: error.code, message: error.message } });
            }
            logger.error(
              { path: req.path, err: error },
              'Response representation contract violation',
            );
            res.status(500);
            return json({
              error: {
                code: 'RESPONSE_SCHEMA_ERROR',
                message: 'Unexpected response from the server.',
              },
            });
          }
        }
        return json(parsed.data);
      }
      return json(body);
    };
    next();
  };
}
