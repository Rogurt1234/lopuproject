import type { RequestHandler } from 'express';
import { assertFeatureRule } from '../services/flags/index.js';

export const featureGates: RequestHandler = async (req, _res, next) => {
  const path = req.path;
  if (path.startsWith('/me/') && !req.user) return next();
  const key = /^\/news(?:\/|$)/.test(path)
    ? 'data.news'
    : /^\/weather(?:\/|$)/.test(path)
      ? 'data.weather'
      : /^\/me\/forecast-settings$/.test(path)
        ? 'integration.forecast'
        : /^\/electricity(?:\/|$)/.test(path)
          ? 'data.electricity'
          : /^\/markets(?:\/|$)/.test(path)
            ? 'data.markets'
            : /^\/currency(?:\/|$)/.test(path)
              ? 'data.currency'
              : /^\/transport(?:\/|$)/.test(path)
                ? 'data.transport'
                : /^\/countries(?:\/|$)/.test(path)
                  ? 'data.countries'
                  : /^\/signals(?:\/|$)/.test(path)
                    ? 'data.signals'
                    : /^\/events(?:\/|$)/.test(path)
                      ? 'data.news'
                      : null;
  if (key) await assertFeatureRule(key);
  next();
};
