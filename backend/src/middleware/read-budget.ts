import type { RequestHandler } from 'express';
import { requestContext } from '../lib/request-context.js';
export const readBudget: RequestHandler = (_req, res, next) => {
  const context = requestContext.getStore();
  if (!context?.deadlineAt) {
    next();
    return;
  }
  const controller = new AbortController();
  context.signal = controller.signal;
  const json = res.json.bind(res),
    send = res.send.bind(res);
  res.json = (body) => (res.writableEnded ? res : json(body));
  res.send = (body) => (res.writableEnded ? res : send(body));
  const timer = setTimeout(
    () => {
      if (res.headersSent || res.writableEnded) return;
      controller.abort();
      res.status(503).json({
        error: {
          code: 'UPSTREAM_UNAVAILABLE',
          message: 'Data exceeded its response deadline; retry shortly.',
        },
      });
    },
    Math.max(1, context.deadlineAt - Date.now()),
  );
  timer.unref();
  res.once('finish', () => clearTimeout(timer));
  res.once('close', () => {
    clearTimeout(timer);
    if (!res.writableFinished) controller.abort();
  });
  next();
};
