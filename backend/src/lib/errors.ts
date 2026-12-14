import type { ErrorRequestHandler } from 'express';
import { Prisma } from '@prisma/client';
import { ZodError } from 'zod';
import { logger } from '../logger.js';
import { trackError } from '../services/error-tracking.js';
import { requestContext } from './request-context.js';
import { UpstreamError } from './http.js';
import { CircuitOpen } from './circuit.js';
import { wantsCanonical } from '../api/conventions/representation.js';
import { CursorInputError } from './cursor-error.js';

export class AppError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}
export const errorHandler: ErrorRequestHandler = (error: unknown, req, res, _next) => {
  if (res.writableEnded) {
    logger.warn(
      { err: error, path: req.path, requestId: requestContext.getStore()?.requestId },
      'Late request failure after a completed response',
    );
    return;
  }
  if (res.headersSent) {
    _next(error);
    return;
  }
  res.set('Cache-Control', 'no-store');
  if (error instanceof CursorInputError) {
    res.status(error.status).json({ error: { code: error.code, message: error.message } });
    return;
  }
  if (error instanceof ZodError) {
    res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        ...(wantsCanonical(req)
          ? {
              details: error.issues.map((issue) => ({
                path: issue.path.join('.') || 'input',
                code: issue.code,
              })),
            }
          : {}),
        message: error.issues
          .map((issue) => `${issue.path.join('.') || 'input'}: ${issue.message}`)
          .join('; '),
      },
    });
    return;
  }
  if (error instanceof AppError) {
    if (error.status >= 500) {
      logger.error(
        {
          err: error,
          code: error.code,
          requestId: requestContext.getStore()?.requestId,
          path: req.path,
          method: req.method,
        },
        'Request failed',
      );
      if (error.status === 500) void trackError(error, requestContext.getStore()?.requestId);
    }
    res.status(error.status).json({ error: { code: error.code, message: error.message } });
    return;
  }
  const code = error && typeof error === 'object' && 'code' in error ? String(error.code) : '';
  const causeCode =
    error instanceof Error &&
    error.cause &&
    typeof error.cause === 'object' &&
    'code' in error.cause
      ? String(error.cause.code)
      : '';
  const database =
    error instanceof Prisma.PrismaClientInitializationError ||
    /^P10\d\d$/.test(code) ||
    ['P2021', 'P2022', 'P2024', 'P2028', 'P2034', 'P2037'].includes(code) ||
    (error instanceof Prisma.PrismaClientKnownRequestError &&
      code === 'P2010' &&
      /^(08|53|57P0[123])/.test(String(error.meta?.code ?? ''))) ||
    (error instanceof Prisma.PrismaClientUnknownRequestError &&
      /database|disk|locked|closed|connection/i.test(error.message));
  if (
    database ||
    error instanceof UpstreamError ||
    error instanceof CircuitOpen ||
    (error instanceof Error && ['AbortError', 'TimeoutError'].includes(error.name)) ||
    [
      'ECONNREFUSED',
      'ECONNRESET',
      'ENOTFOUND',
      'ETIMEDOUT',
      'EHOSTUNREACH',
      'UND_ERR_CONNECT_TIMEOUT',
      'ENOSPC',
    ].includes(code || causeCode)
  ) {
    const operationalCode = database
      ? 'DATABASE_UNAVAILABLE'
      : code === 'ENOSPC'
        ? 'DISK_LOW'
        : 'UPSTREAM_UNAVAILABLE';
    logger.warn({ err: error, code: operationalCode, path: req.path }, 'Dependency unavailable');
    res.status(503).json({
      error: {
        code: operationalCode,
        message: 'A required data service is temporarily unavailable; retry shortly.',
      },
    });
    return;
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
    res.status(409).json({ error: { code: 'CONFLICT', message: 'This record already exists.' } });
    return;
  }
  if (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    ['P2025', 'P2003'].includes(error.code)
  ) {
    res.status(error.code === 'P2025' ? 404 : 409).json({
      error: {
        code: error.code === 'P2025' ? 'NOT_FOUND' : 'CONFLICT',
        message: 'A referenced record is no longer available.',
      },
    });
    return;
  }
  if (error instanceof URIError && 'status' in error && error.status === 400) {
    res.status(400).json({
      error: { code: 'VALIDATION_ERROR', message: 'Request URL encoding is invalid.' },
    });
    return;
  }
  if (error instanceof SyntaxError && 'body' in error) {
    res
      .status(400)
      .json({ error: { code: 'INVALID_JSON', message: 'Request body must be valid JSON.' } });
    return;
  }
  if (typeof error === 'object' && error !== null && 'status' in error && error.status === 413) {
    res
      .status(413)
      .json({ error: { code: 'BODY_TOO_LARGE', message: 'Request body is too large.' } });
    return;
  }
  logger.error(
    {
      err: error,
      requestId: requestContext.getStore()?.requestId,
      path: req.path,
      method: req.method,
    },
    'Request failed',
  );
  void trackError(error, requestContext.getStore()?.requestId);
  res
    .status(500)
    .json({ error: { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred.' } });
};
