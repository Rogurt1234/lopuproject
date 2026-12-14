import express, { type RequestHandler } from 'express';
import { localizeErrorBody } from './lib/localization.js';
import { dailyRouter } from './routes/daily.js';
import { retiredRouter } from './routes/retired.js';
import { transportRouter } from './routes/transport.js';
import { energyDataRouter } from './routes/energy-data.js';
import { screenRouter } from './routes/screen.js';
import { invalidateScreenSnapshots } from './services/screen.js';
import { httpDelivery } from './middleware/http-delivery.js';
import { readSnapshots } from './middleware/read-snapshots.js';
import { invalidateReadSnapshots } from './services/read-snapshots.js';
import { invalidateEnergySummaries } from './services/energy-data.js';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { config } from './config.js';
import { publicDataPath } from './api/access-policy.js';
import { finalisationRouter } from './routes/finalisation.js';
import { compileEndpointMatcher } from './api/endpoint-matcher.js';
const endpointForPath = compileEndpointMatcher(endpoints);
let cachedDocumentation: ReturnType<typeof openApiResponseSchema.parse> | undefined;
const documentation = () =>
  (cachedDocumentation ??= openApiResponseSchema.parse(openApiDocument()));
let cachedDocsUi: ReturnType<typeof swaggerUi.setup> | undefined;
const serveDocsUi: RequestHandler = (req, res, next) => {
  cachedDocsUi ??= swaggerUi.setup(documentation(), { customSiteTitle: 'Hommik API' });
  return cachedDocsUi(req, res, next);
};
import { AppError } from './lib/errors.js';
import { authenticate, protectOrigin, requireUser } from './middleware/auth.js';
import { imagesRouter } from './routes/images.js';
import { clientErrorsRouter } from './routes/client-errors.js';
import { imageRequestLimit } from './api/image-types.js';
import { errorHandler } from './lib/errors.js';
import { dataRouter } from './routes/data.js';
import { authRouter } from './routes/auth.js';
import { meRouter } from './routes/me.js';
import { featureRouter } from './routes/features.js';
import { capabilityRouter } from './routes/capabilities.js';
import { personalRouter } from './routes/personal.js';
import rateLimit, { ipKeyGenerator } from 'express-rate-limit';
import { authenticateDevice } from './middleware/device.js';
import { phoneSetupRouter } from './routes/phone-setup.js';
import { remoteDisplayRouter } from './routes/remote-display.js';
import { clockSettingsRouter, timeRouter } from './routes/clock.js';
import { managedCalendarRouter } from './routes/managed-calendars.js';
import { stopPickerRouter } from './routes/stop-picker.js';
import { registrationDraftRouter } from './routes/registration-drafts.js';
import { displayMediaRouter } from './routes/display-media.js';
import swaggerUi from 'swagger-ui-express';
import { contractMiddleware, openApiDocument, healthSchema } from './api/schemas.js';
import { healthStatus } from './services/monitoring.js';
import { operationsRouter } from './routes/operations.js';
import { logger } from './logger.js';
import { v3Router } from './routes/v3.js';
import { v4Router } from './routes/v4.js';
import { v5Router } from './routes/v5.js';
import { v6Router } from './routes/v6.js';
import { v7Router } from './routes/v7.js';
import { homeRouter } from './routes/home.js';
import { householdRouter } from './routes/households.js';
import { forecastRouter } from './routes/forecast.js';
import { randomUUID } from 'node:crypto';
import { requestContext } from './lib/request-context.js';
import { increment, observe } from './services/metrics.js';
import { observabilityRouter, adminStatusRouter } from './routes/observability.js';
import { lifecycle } from './services/readiness.js';
import { basemapRouter } from './routes/basemap.js';
import { fastData } from './services/fast-data.js';
import { readBudget } from './middleware/read-budget.js';
import { requireAdmin } from './routes/v5.js';
import { adminAudit } from './middleware/admin-audit.js';
import { adminRouter } from './routes/admin.js';
import { feedbackRouter } from './routes/feedback.js';
import { analyticsRouter } from './routes/analytics.js';
import { emailRouter } from './routes/email.js';
import { pushRouter } from './routes/push.js';
import { experimentsRouter } from './routes/experiments.js';
import { releasesRouter } from './routes/releases.js';
import { translationsRouter } from './routes/translations.js';
import { narrationRouter } from './routes/narration.js';
import { coverageRouter } from './routes/coverage.js';
import { storySummaryRouter } from './routes/story-summary.js';
import { officialSourcesRouter } from './routes/official-sources.js';
import { classifiersRouter } from './routes/classifiers.js';
import { featureGates } from './middleware/features.js';
import { openApiResponseSchema } from './api/documentation-types.js';
import { endpoints } from './api/schemas.js';
import { requestLocale } from './middleware/request-locale.js';
import { createCatalogueQueries } from './api/conventions/catalogues.js';
import { createHistoryQueries } from './api/conventions/histories.js';
import { createViewQueries } from './api/conventions/views.js';
import {
  canonicalError,
  CANONICAL_JSON,
  wantsCanonical,
} from './api/conventions/representation.js';

function boundedAuthentication(handler: RequestHandler): RequestHandler {
  return (req, res, next) => {
    if (req.path === '/public/intro') return next();
    if (!requestContext.getStore()?.deadlineAt) return handler(req, res, next);
    return fastData(() =>
      Promise.resolve(
        handler(req, res, (error) => {
          if (!res.headersSent) next(error);
        }),
      ),
    ).catch((error) => {
      if (!res.headersSent) next(error);
    });
  };
}

export function createApp() {
  const apiLimit = config.API_RATE_LIMIT,
    userLimit = config.USER_RATE_LIMIT;
  const app = express();
  app.set('case sensitive routing', true);
  app.disable('x-powered-by');
  app.set('trust proxy', config.TRUST_PROXY_HOPS);
  app.use(helmet());
  app.use(httpDelivery);
  app.use((req, res, next) => {
    const json = res.json.bind(res);
    res.json = (body: unknown) => {
      const path = req.originalUrl.split('?')[0]!;
      if (
        res.statusCode >= 400 &&
        wantsCanonical(req) &&
        path.startsWith('/api/v1/') &&
        path !== '/api/v1/health'
      ) {
        res.vary('Accept');
        res.vary('Accept-Language');
        res.type(CANONICAL_JSON);
        return json(localizeErrorBody(canonicalError(body, res), req, res));
      }
      return json(localizeErrorBody(body, req, res));
    };
    next();
  });
  app.use((req, res, next) => {
    const requestId = randomUUID();
    const endpoint = endpointForPath(req.method, req.path.replace(/^\/api\/v1/, ''));
    if (endpoint) res.locals.routeName = endpoint.method.toUpperCase() + ' ' + endpoint.path;
    res.set('X-Request-ID', requestId);
    const start = Date.now();
    res.once('finish', () => {
      if (
        !['GET', 'HEAD', 'OPTIONS'].includes(req.method) &&
        res.statusCode < 400 &&
        req.originalUrl.startsWith('/api/v1/')
      ) {
        const adminMutation = req.originalUrl.startsWith('/api/v1/admin/');
        if (adminMutation) invalidateEnergySummaries();
        invalidateReadSnapshots(
          adminMutation ? undefined : (req.user?.id ?? req.device?.ownerId ?? undefined),
        );
        if (/^\/api\/v1\/(me|onboarding|admin)(\/|$)/.test(req.originalUrl))
          invalidateScreenSnapshots(adminMutation ? undefined : req.user?.id);
      }
      const labels = {
        method: req.method,
        route: String(res.locals.routeName ?? 'unmatched'),
        status: String(res.statusCode),
      };
      increment('hommik_http_requests_total', labels);
      observe('hommik_http_request_duration_seconds', labels, (Date.now() - start) / 1000);
      logger.info(
        {
          method: req.method,
          path: req.originalUrl.split('?')[0],
          requestId,
          statusCode: res.statusCode,
          durationMs: Date.now() - start,
        },
        'HTTP request',
      );
    });
    requestContext.run(
      {
        requestId,
        ...(req.method === 'GET' && req.path.startsWith('/api/v1/') && req.path !== '/api/v1/stream'
          ? { deadlineAt: Date.now() + (req.path.startsWith('/api/v1/transport/') ? 2700 : 7900) }
          : {}),
      },
      next,
    );
  });
  app.use(
    cors({
      origin: [new URL(config.VITE_ORIGIN).origin, new URL(config.PUBLIC_APP_URL).origin],
      credentials: true,
      exposedHeaders: [
        'X-Request-ID',
        'X-Hommik-Updated-At',
        'X-Hommik-Stale',
        'ETag',
        'Cache-Control',
        'Content-Encoding',
        'X-Hommik-Cache',
        'X-Server-Time-Ms',
      ],
    }),
  );
  app.use(readBudget);
  app.use((req, res, next) => {
    if (lifecycle.draining && req.path.startsWith('/api/v1')) {
      res
        .status(503)
        .json({ error: { code: 'DRAINING', message: 'Server is draining; reconnect shortly.' } });
      return;
    }
    next();
  });
  for (const path of [
    '/api/v1/auth/login',
    '/api/v1/auth/register',
    '/api/v1/auth/forgot',
    '/api/v1/auth/resend-verification',
    '/api/v1/auth/reset',
    '/api/v1/devices/register',
    '/api/v1/devices/pair',
    '/api/v1/devices/pairing-code',
  ])
    app.use(
      path,
      rateLimit({
        windowMs: 15 * 60_000,
        limit: 20,
        standardHeaders: 'draft-8',
        legacyHeaders: false,
        message: {
          error: {
            code: 'RATE_LIMITED',
            message: 'Too many authentication attempts. Please retry later.',
          },
        },
      }),
    );
  app.use(
    '/api/v1/client-errors',
    rateLimit({
      windowMs: 60000,
      limit: 10,
      skip: (req) => req.method !== 'POST',
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      message: { error: { code: 'RATE_LIMITED', message: 'Too many client error reports.' } },
    }),
  );
  const ordinaryJson = express.json({ limit: '64kb', type: ['application/json', CANONICAL_JSON] });
  app.use((req, res, next) =>
    req.method === 'POST' && /^\/api\/v1\/me\/images\/?$/.test(req.path)
      ? next()
      : ordinaryJson(req, res, next),
  );
  app.use(
    '/api/v1/email/unsubscribe',
    express.urlencoded({ extended: false, limit: '4kb', parameterLimit: 2 }),
  );
  app.use(cookieParser());
  app.use(observabilityRouter);
  app.get(['/health', '/api/v1/health'], async (_req, res) => {
    const status = healthSchema.parse(await healthStatus());
    res.status(status.database === 'ok' ? 200 : 503).json(status);
  });
  app.get('/api/openapi.json', (_req, res) => {
    res.set('Cache-Control', 'public, max-age=300');
    res.json(documentation());
  });
  app.use('/api/docs', swaggerUi.serve, serveDocsUi);
  app.use(
    '/api/v1',
    (req, res, next) => {
      res.set(
        'Cache-Control',
        /^\/(?:auth|me|admin|devices|s|setup|r|remote)(?:\/|$)/.test(req.path)
          ? 'no-store'
          : 'private, max-age=0, must-revalidate',
      );
      if (req.path === '/screen' || /^\/devices\/[^/]+\/(?:feed|heartbeat)$/.test(req.path))
        res.set('X-Server-Time-Ms', String(Date.now()));
      next();
    },
    protectOrigin,
    (req, res, next) => {
      const session = (req.cookies as Record<string, unknown> | undefined)?.hommik_session;
      if (!publicDataPath(req.path) && !session && !req.get('authorization'))
        throw new AppError(401, 'AUTH_REQUIRED', 'Please sign in.');
      if (
        !lifecycle.ready &&
        !['/layers', '/health', '/public/intro', '/time'].includes(req.path) &&
        !req.path.startsWith('/map/')
      ) {
        res.status(503).json({
          error: { code: 'SERVICE_STARTING', message: 'Database is not ready; retry shortly.' },
        });
        return;
      }
      next();
    },
    boundedAuthentication(authenticate),
    boundedAuthentication(authenticateDevice),
    (req, _res, next) => {
      if (!req.user && !req.device && !publicDataPath(req.path))
        throw new AppError(401, 'AUTH_REQUIRED', 'Please sign in.');
      next();
    },
    requestLocale(endpoints),
    (req, _res, next) => {
      const context = requestContext.getStore();
      if (context)
        context.featureSubject = req.device
          ? { deviceId: req.device.id }
          : req.user
            ? { userId: req.user.id }
            : {};
      next();
    },
  );
  app.use('/api/v1/admin', requireAdmin, adminAudit);
  const imageUploadParser = express.Router();
  imageUploadParser.use(
    requireUser,
    rateLimit({
      windowMs: 60000,
      limit: 20,
      keyGenerator: (req) => 'image:' + req.user!.id,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      message: { error: { code: 'RATE_LIMITED', message: 'Too many image uploads.' } },
    }),
    express.json({
      limit: imageRequestLimit(config.IMAGE_MAX_UPLOAD_BYTES),
      type: ['application/json', CANONICAL_JSON],
    }),
  );
  app.use('/api/v1/me/images', (req, res, next) =>
    req.method === 'POST' && req.path === '/' ? imageUploadParser(req, res, next) : next(),
  );
  app.use(
    '/api/v1',
    rateLimit({
      windowMs: 15 * 60_000,
      limit: (req) => (req.user || req.device ? userLimit : apiLimit),
      keyGenerator: (req) =>
        req.device
          ? 'device:' + req.device.id
          : req.user
            ? 'user:' + req.user.id
            : ipKeyGenerator(req.ip ?? '127.0.0.1'),
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      message: { error: { code: 'RATE_LIMITED', message: 'Account request limit reached.' } },
    }),
    rateLimit({
      windowMs: 60000,
      limit: config.WRITE_RATE_LIMIT,
      skip: (req) => ['GET', 'HEAD', 'OPTIONS'].includes(req.method),
      keyGenerator: (req) =>
        req.device
          ? 'device:' + req.device.id
          : req.user
            ? 'user:' + req.user.id
            : ipKeyGenerator(req.ip ?? '127.0.0.1'),
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      message: { error: { code: 'RATE_LIMITED', message: 'Too many write requests.' } },
    }),
    retiredRouter,
    createCatalogueQueries(endpoints),
    createHistoryQueries(endpoints),
    createViewQueries(endpoints),
    contractMiddleware,
    featureGates,
    readSnapshots,
  );
  app.use('/api/v1', finalisationRouter);
  app.use('/api/v1', adminRouter);
  app.use('/api/v1', imagesRouter);
  app.use('/api/v1', clientErrorsRouter);
  app.use('/api/v1', feedbackRouter);
  app.use('/api/v1', analyticsRouter);
  app.use('/api/v1', emailRouter);
  app.use('/api/v1', pushRouter);
  app.use('/api/v1', experimentsRouter);
  app.use('/api/v1', releasesRouter);
  app.use('/api/v1', translationsRouter);
  app.use('/api/v1', narrationRouter);
  app.use('/api/v1', coverageRouter);
  app.use('/api/v1', storySummaryRouter);
  app.use('/api/v1', officialSourcesRouter);
  app.use('/api/v1', classifiersRouter);
  app.use('/api/v1/admin', adminStatusRouter);
  app.use('/api/v1', forecastRouter);
  app.use('/api/v1', energyDataRouter);
  app.use('/api/v1', screenRouter);
  app.use('/api/v1', basemapRouter);
  app.use('/api/v1', displayMediaRouter);
  app.use('/api/v1', homeRouter);
  app.use('/api/v1', householdRouter);
  app.use('/api/v1', managedCalendarRouter);
  app.use('/api/v1', phoneSetupRouter);
  app.use('/api/v1', registrationDraftRouter);
  app.use('/api/v1', remoteDisplayRouter);
  app.use('/api/v1', clockSettingsRouter);
  app.use('/api/v1', timeRouter);
  app.use('/api/v1', v7Router);
  app.use('/api/v1', v6Router);
  app.use('/api/v1', v5Router);
  app.use('/api/v1/admin', operationsRouter);
  app.use('/api/v1/auth', authRouter);
  app.use('/api/v1/me', meRouter);
  app.use('/api/v1/me', personalRouter);
  app.use('/api/v1', v4Router);
  app.use('/api/v1', v3Router);
  app.use('/api/v1', featureRouter);
  app.use('/api/v1', transportRouter);
  app.use('/api/v1', stopPickerRouter);
  app.use('/api/v1', capabilityRouter);
  app.use('/api/v1', dailyRouter);
  app.use('/api/v1', dataRouter);
  app.use((_req, res) => {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Endpoint not found.' } });
  });
  app.use(errorHandler);
  return app;
}
