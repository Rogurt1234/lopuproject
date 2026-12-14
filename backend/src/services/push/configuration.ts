import { createECDH, ECDH, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import { config } from '../../config.js';
let previous = '',
  configured = false;
export function validPushPoint(value: string) {
  try {
    if (!/^[A-Za-z0-9_-]{87}$/.test(value)) return false;
    const bytes = Buffer.from(value, 'base64url');
    if (bytes.length !== 65 || bytes[0] !== 4 || bytes.toString('base64url') !== value)
      return false;
    ECDH.convertKey(bytes, 'prime256v1');
    return true;
  } catch {
    return false;
  }
}
export function pushConfigured() {
  const fingerprint = [
    config.VAPID_PUBLIC_KEY,
    config.VAPID_PRIVATE_KEY,
    config.VAPID_SUBJECT,
  ].join('\0');
  if (fingerprint === previous) return configured;
  previous = fingerprint;
  configured = false;
  try {
    if (
      !validPushPoint(config.VAPID_PUBLIC_KEY) ||
      !/^[A-Za-z0-9_-]{43}$/.test(config.VAPID_PRIVATE_KEY)
    )
      return false;
    const key = Buffer.from(config.VAPID_PRIVATE_KEY, 'base64url');
    if (key.length !== 32) return false;
    const curve = createECDH('prime256v1');
    curve.setPrivateKey(key);
    if (!timingSafeEqual(curve.getPublicKey(), Buffer.from(config.VAPID_PUBLIC_KEY, 'base64url')))
      return false;
    const subject = new URL(config.VAPID_SUBJECT);
    if (subject.protocol === 'mailto:') configured = z.email().safeParse(subject.pathname).success;
    else configured = subject.protocol === 'https:' && !subject.username && !subject.password;
  } catch {
    configured = false;
  }
  return configured;
}
export function pushService(endpoint: string) {
  const url = new URL(endpoint);
  if (url.protocol !== 'https:' || url.username || url.password || url.hash || url.port)
    return null;
  if (url.hostname === 'fcm.googleapis.com') return 'google' as const;
  if (/^(?:[a-z0-9-]+\.)?push\.services\.mozilla\.com$/.test(url.hostname))
    return 'mozilla' as const;
  if (url.hostname === 'web.push.apple.com') return 'apple' as const;
  if (/^[a-z0-9.-]+\.notify\.windows\.com$/.test(url.hostname)) return 'windows' as const;
  return null;
}
export const pushOrigin = () => 'real';
