import { z } from 'zod';
import { setTimeout as delay } from 'node:timers/promises';
import { config } from '../../config.js';
import { publicFetch } from '../../lib/public-url.js';
import { logger } from '../../logger.js';
import { recordUpstream } from '../monitoring.js';
import { recordQuality } from '../quality/observe.js';
import { recordSource } from '../maps/sources.js';
import type { FeatureSubject } from '../../api/feature-types.js';
import { translationPolicy } from './policy.js';
import { reserveTranslationSlot, translationCooldown } from './rate.js';
export type ProviderName = 'tartunlp' | 'argos';
export type ProviderReason =
  | 'FEATURE_DISABLED'
  | 'FLAGS_UNAVAILABLE'
  | 'NOT_CONFIGURED'
  | 'UPSTREAM_UNAVAILABLE'
  | 'MODEL_NOT_INSTALLED';
export class TranslationFailure extends Error {
  constructor(
    public reason: ProviderReason,
    public status?: number,
  ) {
    super(reason);
  }
}
const output = z.array(z.string().min(1).max(8000)).min(1).max(40);
async function jsonBody(response: Response) {
  const reader = response.body?.getReader();
  if (!reader) throw new TranslationFailure('UPSTREAM_UNAVAILABLE');
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const part = await reader.read();
      if (part.done) break;
      size += part.value.byteLength;
      if (size > 1_000_000) throw new TranslationFailure('UPSTREAM_UNAVAILABLE');
      chunks.push(part.value);
    }
  } finally {
    await reader.cancel().catch(() => undefined);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8')) as unknown;
}
export async function translateTexts(
  provider: ProviderName,
  texts: string[],
  source: 'et' | 'en',
  target: 'et' | 'en',
  deadline: number,
  subject?: FeatureSubject,
) {
  const upstream = provider === 'tartunlp' ? 'api.tartunlp.ai' : 'translation.local';
  for (let attempt = 0; attempt <= Math.min(config.HTTP_RETRIES, 1); attempt++) {
    let status: number | undefined;
    let attempted = false;
    try {
      const policy = await translationPolicy(subject);
      if (!policy.enabled) throw new TranslationFailure(policy.reason ?? 'FEATURE_DISABLED');
      if (!policy[provider]) throw new TranslationFailure('NOT_CONFIGURED');
      await reserveTranslationSlot(provider, deadline);
      const remaining = deadline - Date.now();
      if (remaining <= 0) throw new TranslationFailure('UPSTREAM_UNAVAILABLE');
      const signal = AbortSignal.timeout(
        Math.max(1, Math.min(config.TRANSLATION_TIMEOUT_MS, remaining)),
      );
      attempted = true;
      const response =
        provider === 'tartunlp'
          ? await publicFetch('https://api.tartunlp.ai/translation/v2', {
              method: 'POST',
              maxBytes: 1_000_000,
              signal,
              redirect: 'error',
              headers: {
                'Content-Type': 'application/json',
                'User-Agent': 'Hommik/20',
                ...(config.TARTUNLP_API_KEY ? { 'x-api-key': config.TARTUNLP_API_KEY } : {}),
              },
              body: JSON.stringify({
                text: texts,
                src: source,
                tgt: target,
                domain: 'general',
                application: 'hommik',
              }),
            })
          : await fetch(new URL('/translate', config.TRANSLATION_LOCAL_URL), {
              method: 'POST',
              signal,
              redirect: 'error',
              headers: {
                'Content-Type': 'application/json',
                Authorization: 'Bearer ' + config.TRANSLATION_SERVICE_TOKEN,
              },
              body: JSON.stringify({ texts, source, target }),
            });
      status = response.status;
      if (status === 429) {
        await translationCooldown(provider, response.headers.get('retry-after'));
        await response.body?.cancel();
        throw new TranslationFailure('UPSTREAM_UNAVAILABLE', 429);
      }
      const body = await jsonBody(response);
      if (!response.ok) {
        const error = z.object({ error: z.object({ code: z.string() }) }).safeParse(body);
        throw new TranslationFailure(
          error.success && error.data.error.code === 'MODEL_NOT_INSTALLED'
            ? 'MODEL_NOT_INSTALLED'
            : 'UPSTREAM_UNAVAILABLE',
          status,
        );
      }
      const parsed =
        provider === 'tartunlp'
          ? z.object({ result: output }).parse(body).result
          : z
              .object({ translations: output, provider: z.literal('argos') })
              .strict()
              .parse(body).translations;
      if (parsed.length !== texts.length) throw new TranslationFailure('UPSTREAM_UNAVAILABLE');
      await recordUpstream(upstream, true);
      await recordSource(upstream, true);
      await recordQuality({ sourceId: upstream, itemCount: parsed.length, success: true });
      return parsed;
    } catch (error) {
      const failure =
        error instanceof TranslationFailure
          ? error
          : new TranslationFailure('UPSTREAM_UNAVAILABLE', status);
      if (
        failure.reason === 'FEATURE_DISABLED' ||
        failure.reason === 'FLAGS_UNAVAILABLE' ||
        failure.reason === 'NOT_CONFIGURED'
      )
        throw failure;
      if (!attempted) throw failure;
      await recordUpstream(upstream, false);
      await recordSource(upstream, false, failure.reason);
      await recordQuality({
        sourceId: upstream,
        itemCount: 0,
        success: false,
        errorCode: failure.reason,
      });
      logger.warn(
        { provider, attempt, status: failure.status, code: failure.reason },
        'Translation provider unavailable',
      );
      const wait = 250 * 2 ** attempt;
      if (
        failure.reason === 'MODEL_NOT_INSTALLED' ||
        failure.status === 429 ||
        (failure.status !== undefined && failure.status < 500) ||
        attempt === Math.min(config.HTTP_RETRIES, 1) ||
        Date.now() + wait >= deadline
      )
        throw failure;
      await delay(wait);
    }
  }
  throw new TranslationFailure('UPSTREAM_UNAVAILABLE');
}
