import { setTimeout as delay } from 'node:timers/promises';
import { config } from '../../config.js';
import { publicFetch } from '../../lib/public-url.js';
import { reserveTranslationSlot, translationCooldown } from '../translations/rate.js';
import { recordSource } from '../maps/sources.js';
import { recordUpstream } from '../monitoring.js';
import { recordQuality } from '../quality/observe.js';
import { narrationPolicy } from './policy.js';
import { joinWav, parseWav, speechChunks } from './wav.js';
const source = 'tartunlp-tts';
export async function synthesizeSpeech(text: string, deadline: number) {
  const chunks: Buffer[] = [];
  for (const part of speechChunks(text)) {
    let done = false;
    for (let attempt = 0; attempt <= Math.min(config.HTTP_RETRIES, 1); attempt++) {
      const policy = await narrationPolicy({});
      if (!policy.provider) throw new Error(policy.reason ?? 'FEATURE_DISABLED');
      await reserveTranslationSlot(source, deadline);
      if (Date.now() >= deadline) throw new Error('UPSTREAM_UNAVAILABLE');
      let actual = false,
        status = 0;
      try {
        actual = true;
        const response = await publicFetch('https://api.tartunlp.ai/text-to-speech/v2', {
          method: 'POST',
          redirect: 'error',
          timeoutMs: Math.min(8000, deadline - Date.now()),
          maxBytes: 16 * 1024 * 1024,
          headers: {
            'Content-Type': 'application/json',
            'User-Agent': 'Hommik/21',
            ...(config.TARTU_TTS_API_KEY ? { 'x-api-key': config.TARTU_TTS_API_KEY } : {}),
          },
          body: JSON.stringify({ text: part, speaker: 'mari', speed: 1 }),
        });
        status = response.status;
        if (status === 429) {
          await translationCooldown(source, response.headers.get('retry-after'));
          await response.body?.cancel();
          throw new Error('UPSTREAM_UNAVAILABLE');
        }
        if (
          !response.ok ||
          !/^audio\/wav(?:;|$)/i.test(response.headers.get('content-type') ?? '')
        ) {
          await response.body?.cancel();
          throw new Error('UPSTREAM_UNAVAILABLE');
        }
        const bytes = Buffer.from(await response.arrayBuffer());
        parseWav(bytes);
        if (chunks.reduce((sum, chunk) => sum + chunk.length, 0) + bytes.length > 16 * 1024 * 1024)
          throw new Error('CAPACITY_EXCEEDED');
        chunks.push(bytes);
        await recordSource(source, true);
        await recordUpstream(source, true);
        await recordQuality({ sourceId: source, itemCount: 1, success: true });
        done = true;
        break;
      } catch (error) {
        if (actual) {
          await recordSource(source, false, 'UPSTREAM_UNAVAILABLE');
          await recordUpstream(source, false);
          await recordQuality({
            sourceId: source,
            itemCount: 0,
            success: false,
            errorCode: 'UPSTREAM_UNAVAILABLE',
          });
        }
        if (
          status === 429 ||
          (status > 0 && status < 500) ||
          attempt === Math.min(config.HTTP_RETRIES, 1) ||
          Date.now() + 250 >= deadline
        )
          throw error;
        await delay(250);
      }
    }
    if (!done) throw new Error('UPSTREAM_UNAVAILABLE');
  }
  return joinWav(chunks);
}
