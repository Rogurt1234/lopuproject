import type { z } from 'zod';
import fixture from './examples.json' with { type: 'json' };
import settingsFixture from './data/v31-settings-schema.json' with { type: 'json' };
import activityFixture from './data/v32-activity.json' with { type: 'json' };
import searchFixture from './data/v33-search.json' with { type: 'json' };
import i18nFixture from './data/v34-i18n.json' with { type: 'json' };
import imageFixture from './data/v35-images.json' with { type: 'json' };
import clientErrorFixture from './data/v36-client-errors.json' with { type: 'json' };
import finalisationFixture from './data/v37-finalisation.json' with { type: 'json' };
import transportFixture from './data/v38-transport.json' with { type: 'json' };
import dataFixture from './data/v38-data.json' with { type: 'json' };
import indexFixture from './data/v38-index-heatmaps.json' with { type: 'json' };
import screenFixture from './data/v38-screen.json' with { type: 'json' };
import phoneSetupFixture from './data/v39-phone-setup.json' with { type: 'json' };
import remoteFixture from './data/v40-remote-display.json' with { type: 'json' };
import commandFixture from './data/v41-display-commands.json' with { type: 'json' };
import clockFixture from './data/v42-clock.json' with { type: 'json' };
import calendarFixture from './data/v43-calendars.json' with { type: 'json' };
import stopFixture from './data/v44-stop-picker.json' with { type: 'json' };
import draftsFixture from './data/v45-registration-drafts.json' with { type: 'json' };
import scenesFixture from './data/v46-display-scenes.json' with { type: 'json' };
import storageFixture from './data/v47-storage.json' with { type: 'json' };
import type { Endpoint } from '../../src/api/schemas.js';

type RequestExample = { body?: unknown; query?: unknown; headers?: unknown; params?: unknown };
export const apiExamples: {
  responses: Record<string, unknown>;
  requests: Record<string, RequestExample>;
  events: Record<string, unknown>;
} = {
  ...fixture,
  responses: {
    ...fixture.responses,
    'POST /onboarding/drafts': draftsFixture.created,
    'POST /setup/draft': draftsFixture.created,
    'PUT /onboarding/drafts/:id/steps/:step': draftsFixture.status,
    'GET /onboarding/drafts/:id/preview': draftsFixture.preview,
    'GET /onboarding/drafts/:id/geo/search': {
      addresses: [stopFixture.address], places: [], stops: [stopFixture.stop], addressAvailable: true,
      attribution: stopFixture.geoAttribution, updatedAt: stopFixture.time, stale: false,
    },
    'GET /onboarding/drafts/:id/geo/reverse': { address: stopFixture.address, available: true, attribution: stopFixture.geoAttribution, updatedAt: stopFixture.time, stale: false },
    'GET /onboarding/drafts/:id/transport/favourites': stopFixture.favourites,
    'PUT /onboarding/drafts/:id/transport/favourites': stopFixture.favourites,
    'POST /onboarding/drafts/:id/calendars/test': { items: [calendarFixture.event], available: true, updatedAt: stopFixture.time, stale: false },
    'GET /me/setup/next': draftsFixture.next,
    'GET /admin/onboarding/funnel': draftsFixture.funnel,
    'GET /map/estonia': stopFixture.archive,
    'GET /geo/search': {
      addresses: [stopFixture.address], places: [], stops: [stopFixture.stop], addressAvailable: true,
      attribution: stopFixture.geoAttribution, updatedAt: stopFixture.time, stale: false,
    },
    'GET /geo/reverse': { address: stopFixture.address, available: true, attribution: stopFixture.geoAttribution, updatedAt: stopFixture.time, stale: false },
    'GET /remote/:deviceId/geo/search': {
      addresses: [], places: [], stops: [stopFixture.stop], addressAvailable: false,
      attribution: null, updatedAt: stopFixture.time, stale: false,
    },
    'GET /transport/stops/viewport': {
      type: 'FeatureCollection', bbox: stopFixture.bounds, features: [stopFixture.feature],
      truncated: false, updatedAt: stopFixture.time, stale: false,
    },
    'GET /transport/stops/:id': {
      stop: stopFixture.stop, lines: [stopFixture.line], walking: null, updatedAt: stopFixture.time, stale: false,
    },
    'GET /me/transport/favourites': stopFixture.favourites,
    'PUT /me/transport/favourites': stopFixture.favourites,
    'POST /me/calendars': calendarFixture.connection,
    'GET /me/calendars/:id': { connection: calendarFixture.connection.connection, updatedAt: calendarFixture.connection.updatedAt, stale: false },
    'PATCH /me/calendars/:id': { connection: calendarFixture.connection.connection, updatedAt: calendarFixture.connection.updatedAt, stale: false },
    'POST /me/calendars/:id/test': {
      items: [calendarFixture.event], available: true, updatedAt: calendarFixture.connection.updatedAt, stale: false,
    },
    'GET /me/agenda/next': {
      event: calendarFixture.event, startsWithin15Minutes: true, updatedAt: calendarFixture.connection.updatedAt, stale: false,
    },
    'GET /time': clockFixture.time,
    'GET /me/clock-settings': clockFixture.settings,
    'PUT /me/clock-settings': clockFixture.settings,
    'POST /devices/:id/setup-session': phoneSetupFixture.session,
    'GET /setup/:token': phoneSetupFixture.available,
    'POST /setup/by-code': phoneSetupFixture.available,
    'POST /setup/claim': fixture.responses['POST /devices/pair'],
    'POST /devices/:id/setup-credential': phoneSetupFixture.setupCredential,
    'GET /devices/:id/remote-qr': remoteFixture.qr,
    'GET /r/:token': remoteFixture.opened,
    'GET /remote/:deviceId': {
      ...remoteFixture.opened, profile: remoteFixture.profile, name: 'Kodu',
      nowShowing: remoteFixture.nowShowing, attention: remoteFixture.attention,
    },
    'PATCH /remote/:deviceId/profile': { profile: remoteFixture.profile, change: remoteFixture.change },
    'POST /remote/:deviceId/undo': { profile: remoteFixture.profile, change: { ...remoteFixture.change, source: 'undo' } },
    'POST /devices/:id/now-showing': { accepted: true },
    'GET /me/devices/:id': {
      ...fixture.responses['POST /devices/pair'],
      profile: remoteFixture.profile, remote: { ...remoteFixture.owner, history: [remoteFixture.change] },
      rotationTrial: null,
    },
    'POST /me/devices/:id/history/:changeId/restore': {
      profile: remoteFixture.profile, change: { ...remoteFixture.change, source: 'restore' },
    },
    'POST /me/devices/:id/commands/:command': { action: commandFixture.action },
    'GET /me/devices/:id/commands/:actionId': { action: commandFixture.timedOut },
    'POST /me/devices/:id/rotation/:trialId/confirm': { confirmed: true },
    'POST /devices/:id/rotation/:trialId/ack': { expiresAt: commandFixture.rotation.trial.expiresAt },
    'GET /screen': { ...screenFixture.response, rotation: [] },
    'GET /devices/:id/feed': {
      ...fixture.responses['GET /devices/:id/feed'], feedVersion: scenesFixture.feedVersion,
      performanceMode: 'full', cacheBudgetMb: 500, displayOptions: { theme: 'system', heatmaps: { baltic: true, us: true, eu: true } },
      scenes: [scenesFixture.newsScene],
    },
    'GET /admin/stats/storage': storageFixture,
    'GET /markets/heatmap': indexFixture.response,
    ...Object.fromEntries(
      Object.entries(dataFixture.operations).map(([key, row]) => [key, row.response]),
    ),
    ...Object.fromEntries(
      Object.entries(transportFixture.operations).map(([key, row]) => [key, row.response]),
    ),
    ...Object.fromEntries(
      Object.entries(finalisationFixture.operations).map(([key, row]) => [key, row.response]),
    ),
    ...Object.fromEntries(
      Object.entries(clientErrorFixture.operations).map(([key, row]) => [key, row.response]),
    ),
    ...Object.fromEntries(
      Object.entries(imageFixture.operations).map(([key, row]) => [key, row.response]),
    ),
    'GET /settings/schema': settingsFixture.response,
    'GET /me/activity': activityFixture.response,
    'GET /search': searchFixture.response,
    'GET /i18n/:lang': i18nFixture.response,
  },
  requests: {
    ...fixture.requests,
    'GET /devices/:id/feed': { query: {} },
    'GET /display/map/:id': { params: { id: scenesFixture.mapId } },
    'GET /display/image/:key/:variant': { params: { key: scenesFixture.key, variant: scenesFixture.variant } },
    'POST /onboarding/drafts': { body: {} },
    'POST /setup/draft': { body: {} },
    'PUT /onboarding/drafts/:id/steps/:step': { params: { id: draftsFixture.created.draftId, step: 'location' }, body: draftsFixture.step },
    'GET /onboarding/drafts/:id/preview': { params: { id: draftsFixture.created.draftId }, query: { layout: 'portrait' } },
    'GET /onboarding/drafts/:id/geo/search': { params: { id: draftsFixture.created.draftId }, query: { q: 'Viru väljak' } },
    'GET /onboarding/drafts/:id/geo/reverse': { params: { id: draftsFixture.created.draftId }, query: { lat: '59.436198', lon: '24.755250' } },
    'GET /onboarding/drafts/:id/transport/favourites': { params: { id: draftsFixture.created.draftId } },
    'PUT /onboarding/drafts/:id/transport/favourites': { params: { id: draftsFixture.created.draftId }, body: stopFixture.favourites },
    'POST /onboarding/drafts/:id/calendars/test': { params: { id: draftsFixture.created.draftId }, body: draftsFixture.calendar },
    'GET /map/estonia.pmtiles': { query: {} },
    'GET /geo/search': { query: { q: 'Viru väljak' } },
    'GET /geo/reverse': { query: { lat: '59.436198', lon: '24.755250' } },
    'GET /remote/:deviceId/geo/search': { query: { q: 'Estonia' } },
    'GET /transport/stops/viewport': { query: { bbox: stopFixture.bounds.join(','), zoom: '14' } },
    'GET /transport/stops/:id': { params: { id: stopFixture.stop.id } },
    'PUT /me/transport/favourites': { body: stopFixture.favourites },
    'POST /me/calendars': { body: calendarFixture.input },
    'PATCH /me/calendars/:id': { body: { wallPrivacy: 'busy_only' } },
    'POST /me/calendars/:id/test': { body: {} },
    'GET /me/calendars/oauth/google/callback': { query: { error: 'access_denied' } },
    'GET /time': { query: { timezone: clockFixture.time.timezone } },
    'PUT /me/clock-settings': { body: clockFixture.settings },
    'POST /devices/:id/setup-session': { body: phoneSetupFixture.issue },
    'GET /setup/:token': { params: { token: 'FEU-HuzmiTHI6pqJYoqArw' } },
    'POST /setup/by-code': { body: { shortCode: phoneSetupFixture.session.shortCode } },
    'POST /setup/claim': { body: {} },
    'POST /devices/:id/setup-credential': { body: {} },
    'GET /devices/:id/remote-qr': { query: {} },
    'GET /r/:token': { params: { token: 'DAJF25m0NXylwS3H' } },
    'GET /remote/:deviceId': { params: { deviceId: remoteFixture.deviceId } },
    'PATCH /remote/:deviceId/profile': { params: { deviceId: remoteFixture.deviceId }, body: remoteFixture.saved },
    'POST /remote/:deviceId/undo': { params: { deviceId: remoteFixture.deviceId }, body: {} },
    'POST /devices/:id/now-showing': { body: { sceneId: remoteFixture.nowShowing[0]!.sceneId } },
    'POST /me/devices/:id/history/:changeId/restore': { body: {} },
    'POST /me/devices/:id/commands/:command': {
      params: { id: commandFixture.deviceId, command: commandFixture.action.command }, body: {},
    },
    'POST /me/devices/:id/rotation/:trialId/confirm': { body: {} },
    'POST /devices/:id/rotation/:trialId/ack': { body: { applied: true } },
    'GET /screen': { query: { layout: 'desktop' } },
    'GET /markets/heatmap': { query: { index: 'omxt' } },
    ...Object.fromEntries(
      Object.entries(dataFixture.operations).map(([key, row]) => [key, row.request]),
    ),
    ...Object.fromEntries(
      Object.entries(transportFixture.operations).map(([key, row]) => [key, row.request]),
    ),
    ...Object.fromEntries(
      Object.entries(finalisationFixture.operations).map(([key, row]) => [key, row.request]),
    ),
    ...Object.fromEntries(
      Object.entries(clientErrorFixture.operations).map(([key, row]) => [key, row.request]),
    ),
    ...Object.fromEntries(
      Object.entries(imageFixture.operations).map(([key, row]) => [key, row.request]),
    ),
    'GET /settings/schema': { query: settingsFixture.request },
    'GET /me/activity': { query: activityFixture.request },
    'GET /search': { query: searchFixture.request },
    'GET /i18n/:lang': { query: i18nFixture.request.query, params: i18nFixture.request.params },
  },
  events: {
    ...fixture.events, ...transportFixture.events, 'screen.updated': screenFixture.event,
    'feed.updated': { feedVersion: scenesFixture.feedVersion },
    'setup.opened': phoneSetupFixture.opened, 'setup.progress': phoneSetupFixture.progress,
    'profile.changed': remoteFixture.event,
    'device.rotation.trial': commandFixture.rotation,
  },
};

export const exampleKey = (endpoint: Pick<Endpoint, 'method' | 'path'>) =>
  endpoint.method.toUpperCase() + ' ' + endpoint.path;

export function assertApiExamples(endpoints: Endpoint[], events: Record<string, z.ZodType>) {
  const problems: string[] = [];
  const check = (key: string, schema: z.ZodType, example: unknown) => {
    const parsed = schema.safeParse(example);
    if (!parsed.success)
      problems.push(
        key + ': ' + parsed.error.issues.map((issue) => issue.path.join('.') || 'body').join(', '),
      );
  };
  for (const endpoint of endpoints) {
    const key = exampleKey(endpoint);
    if (endpoint.response) {
      if (!Object.hasOwn(apiExamples.responses, key)) problems.push(key + ': missing response');
      else check(key, endpoint.response, apiExamples.responses[key]);
    }
    for (const kind of ['body', 'query', 'headers', 'params'] as const) {
      const schema = endpoint[kind];
      if (!schema) continue;
      const request = apiExamples.requests[key];
      if (!request || !Object.hasOwn(request, kind)) problems.push(key + ': missing ' + kind);
      else check(key + ' ' + kind, schema, request[kind]);
    }
  }
  for (const [name, schema] of Object.entries(events)) {
    if (!Object.hasOwn(apiExamples.events, name))
      problems.push('SSE ' + name + ': missing example');
    else check('SSE ' + name, schema, apiExamples.events[name]);
  }
  for (const name of Object.keys(apiExamples.events))
    if (!(name in events)) problems.push('SSE ' + name + ': obsolete example');
  if (problems.length) throw new Error('Invalid API examples:\n' + problems.join('\n'));
}
