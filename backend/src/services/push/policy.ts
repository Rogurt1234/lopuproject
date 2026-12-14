import type { Notification } from '@prisma/client';
import {
  pushCategoriesSchema,
  pushPayloadSchema,
  type PushCategory,
} from '../../api/push-types.js';
import { serializeNotification } from '../notifications.js';
export const defaultPushCategories = () =>
  pushCategoriesSchema.parse({
    electricity: false,
    world: false,
    transport: false,
    calendar: false,
    household: false,
    automation: false,
    forecast: false,
    digest: false,
    system: false,
  });
export const pushNotice = {
  et: 'Luba valitud tõuketeated. Need võivad olla nähtavad lukustuskuval. Vaiksel ajal ootavad teated järjekorras.',
  en: 'Opt in to selected push notifications. They may appear on the lock screen. Quiet hours defer delivery.',
};
export function pushCategory(type: string): PushCategory {
  if (/forecast/i.test(type)) return 'forecast';
  if (/automation|home-action/i.test(type)) return 'automation';
  if (/digest/i.test(type)) return 'digest';
  if (/household|reminder|parcel/i.test(type)) return 'household';
  if (/calendar/i.test(type)) return 'calendar';
  if (/transport|flight|train/i.test(type)) return 'transport';
  if (/price|electricity|interconnector/i.test(type)) return 'electricity';
  if (/breaking|layer|country|keyword/i.test(type)) return 'world';
  return 'system';
}
function utf8Prefix(value: string, limit: number) {
  let result = '',
    bytes = 0;
  for (const point of value) {
    const size = Buffer.byteLength(point);
    if (bytes + size > limit) break;
    result += point;
    bytes += size;
  }
  return result;
}
export function notificationPushPayload(row: Notification) {
  const notice = serializeNotification(row),
    payload = pushPayloadSchema.parse({
      id: notice.id,
      category: pushCategory(notice.type),
      title: utf8Prefix(notice.title, 200),
      body: utf8Prefix(notice.body, 1600),
      url: '/notifications?notification=' + encodeURIComponent(notice.id),
      createdAt: notice.createdAt,
    });
  while (Buffer.byteLength(JSON.stringify(payload)) > 3000 && payload.body.length)
    payload.body = utf8Prefix(payload.body, Math.floor(Buffer.byteLength(payload.body) / 2));
  if (Buffer.byteLength(JSON.stringify(payload)) > 3000) return null;
  return payload;
}
export function pushRetryAfter(value: unknown, now = new Date()) {
  const seconds = typeof value === 'string' ? Number(value) : NaN;
  const milliseconds = Number.isFinite(seconds)
    ? seconds * 1000
    : typeof value === 'string'
      ? +new Date(value) - +now
      : 60000;
  return Math.min(3600000, Math.max(60000, Number.isFinite(milliseconds) ? milliseconds : 60000));
}
