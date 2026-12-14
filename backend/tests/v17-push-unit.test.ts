import { afterEach, it, expect } from 'vitest';
import type { Notification } from '@prisma/client';
import { config } from '../src/config.js';
import { pushEndpoints } from '../src/api/v17-push.js';
import { pushConfigured, validPushPoint, pushService } from '../src/services/push/configuration.js';
import {
  pushCategory,
  pushRetryAfter,
  notificationPushPayload,
} from '../src/services/push/policy.js';
import { pushSubscriptionInputSchema, pushPayloadSchema } from '../src/api/push-types.js';
import { additionalExportSchema } from '../src/api/privacy-types.js';
import { testVapidConfig } from './support/push.js';
import raw from '../tests/mocks/data/v17-push.json' with { type: 'json' };
import portable from '../tests/mocks/data/v10-privacy.json' with { type: 'json' };
const original = {
  VAPID_PUBLIC_KEY: config.VAPID_PUBLIC_KEY,
  VAPID_PRIVATE_KEY: config.VAPID_PRIVATE_KEY,
  VAPID_SUBJECT: config.VAPID_SUBJECT,
  MOCK_MODE: config.MOCK_MODE,
};
afterEach(() => Object.assign(config, original));
it('validates all new/changed fixture shapes and the current portable export', () => {
  [raw.settings, raw.settings, raw.subscriptions].forEach((value, i) =>
    pushEndpoints[i]!.response!.parse(value),
  );
  pushEndpoints[1]!.body!.parse(raw.settingsInput);
  pushSubscriptionInputSchema.parse(raw.subscriptionInput);
  expect(validPushPoint(raw.subscriptionInput.keys.p256dh)).toBe(true);
  pushPayloadSchema.parse(raw.payload);
  const scan = (value: unknown): void => {
    if (value && typeof value === 'object') {
      if ('schemaVersion' in value && 'records' in value) {
        const d = additionalExportSchema.parse(value);
        expect(d.schemaVersion).toBe(22);
        expect(d.records).toHaveLength(61);
      }
      Object.values(value).forEach(scan);
    }
  };
  scan(portable);
});
it('checks matching VAPID keys/contact and never enables mock sends', () => {
  Object.assign(config, testVapidConfig());
  expect(pushConfigured()).toBe(true);
  config.MOCK_MODE = true;
  expect(pushConfigured()).toBe(false);
  config.MOCK_MODE = false;
  expect(pushConfigured()).toBe(true);
  config.VAPID_PRIVATE_KEY = testVapidConfig().VAPID_PRIVATE_KEY;
  expect(pushConfigured()).toBe(false);
  Object.assign(config, testVapidConfig());
  config.VAPID_SUBJECT = 'file:///private';
  expect(pushConfigured()).toBe(false);
  config.VAPID_PUBLIC_KEY = 'invalid';
  expect(pushConfigured()).toBe(false);
  expect(
    validPushPoint(Buffer.concat([Buffer.from([4]), Buffer.alloc(64)]).toString('base64url')),
  ).toBe(false);
});
for (const [type, category] of [
  ['electricity', 'electricity'],
  ['price', 'electricity'],
  ['interconnector', 'electricity'],
  ['forecast-price', 'forecast'],
  ['automation', 'automation'],
  ['home-action', 'automation'],
  ['digest', 'digest'],
  ['household', 'household'],
  ['reminder', 'household'],
  ['parcel', 'household'],
  ['calendar', 'calendar'],
  ['transport', 'transport'],
  ['flight', 'transport'],
  ['train', 'transport'],
  ['breaking', 'world'],
  ['layer', 'world'],
  ['country', 'world'],
  ['keyword', 'world'],
  ['unknown', 'system'],
] as const)
  it('maps ' + type + ' to its documented opt-in', () => expect(pushCategory(type)).toBe(category));
it('allows only documented HTTPS push hosts without credentials, fragments or custom ports', () => {
  expect(pushService('https://fcm.googleapis.com/fcm/send/id')).toBe('google');
  expect(pushService('https://updates.push.services.mozilla.com/wpush/v2/id')).toBe('mozilla');
  expect(pushService('https://web.push.apple.com/id')).toBe('apple');
  expect(pushService('https://wns.notify.windows.com/id')).toBe('windows');
  for (const url of [
    'http://fcm.googleapis.com/id',
    'https://user:pass@fcm.googleapis.com/id',
    'https://fcm.googleapis.com:444/id',
    'https://fcm.googleapis.com/id#fragment',
    'https://fcm.googleapis.com.evil.example/id',
    'https://127.0.0.1/private',
  ])
    expect(pushService(url)).toBeNull();
});
it('bounds Retry-After seconds/dates and handles invalid provider values', () => {
  const now = new Date('2026-12-03T08:00:00Z');
  expect(pushRetryAfter('300', now)).toBe(300000);
  expect(pushRetryAfter('999999999', now)).toBe(3600000);
  expect(pushRetryAfter('-2', now)).toBe(60000);
  expect(pushRetryAfter('Thu, 03 Dec 2026 08:04:00 GMT', now)).toBe(240000);
  expect(pushRetryAfter('invalid', now)).toBe(60000);
});
it('keeps bounded encrypted payload fields as original text with a controlled relative target', () => {
  const row: Notification = {
    id: 'notification:ä/1',
    userId: 'unit-user',
    alertId: null,
    ruleId: null,
    type: 'electricity',
    title: '"⚡'.repeat(1000),
    body: '雪"\\'.repeat(4000),
    deliveryDate: '2026-12-03',
    createdAt: new Date('2026-12-03T08:00:00Z'),
    readAt: null,
    severity: null,
    data: null,
    householdNoticeId: null,
  };
  const payload = notificationPushPayload(row)!;
  pushPayloadSchema.parse(payload);
  expect(Buffer.byteLength(JSON.stringify(payload))).toBeLessThanOrEqual(3000);
  expect(row.body.startsWith(payload.body)).toBe(true);
  expect(row.title.startsWith(payload.title)).toBe(true);
  expect(payload.url).toBe('/notifications?notification=' + encodeURIComponent(row.id));
  expect(payload.body).not.toContain('�');
});
