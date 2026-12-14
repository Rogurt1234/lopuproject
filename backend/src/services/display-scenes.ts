import { z } from 'zod';
import { config } from '../config.js';
import { displaySceneMeta } from '../api/display-scenes.js';
import type { ScreenData } from '../api/screen-types.js';
import { findDisplayImages } from './display-images.js';

type Speed = 'calm' | 'normal' | 'fast';
type Media = NonNullable<ReturnType<Awaited<ReturnType<typeof findDisplayImages>>>>;
const text = z.object({
  title: z.string().optional(),
  headline: z.string().optional(),
  summary: z.string().optional(),
  id: z.string().optional(),
});
const speedFactor: Record<Speed, number> = { calm: 1.2, normal: 1, fast: 0.8 };
const groups: Record<string, string> = {
  electricity: 'energy',
  'electricity-week': 'energy',
  'world-event': 'map',
  baltic: 'map',
  digest: 'news',
};
const pages: Record<string, string> = {
  weather: '/ilm',
  electricity: '/elekter',
  'electricity-week': '/elekter',
  markets: '/turud',
  baltic: '/kaart',
  transport: '/transport',
  calendar: '/kalender',
  digest: '/uudised',
  signals: '/signaalid',
};

export function readingTime(wordCount: number, speed: Speed, scale = 1) {
  return Math.round(
    Math.max(10000, Math.min(20000, (6000 + 300 * wordCount) * speedFactor[speed] * scale)),
  );
}

export function adjacentImage(previous: string | null, fingerprint: string | null) {
  if (!previous || !fingerprint || previous.length !== fingerprint.length) return false;
  return Array.from(previous).filter((value, index) => value !== fingerprint[index]).length <= 6;
}

export function sceneMeta(
  type: string,
  value: unknown,
  speed: Speed,
  options: { media?: Media; imageUrl?: string | null; phoneUrl?: string; scale?: number } = {},
) {
  const parsed = text.safeParse(value);
  const data = parsed.success ? parsed.data : {};
  const words =
    [data.headline ?? data.title, data.summary]
      .filter(Boolean)
      .join(' ')
      .match(/\p{L}[\p{L}\p{M}\p{N}'-]*/gu)?.length ?? 0;
  const phonePath =
    pages[type] ??
    (type === 'world-event' && data.id ? '/kaart?event=' + encodeURIComponent(data.id) : null);
  return displaySceneMeta.parse({
    dwellMs: readingTime(words, speed, options.scale),
    images: options.media?.images ?? [],
    imageQuality: options.media?.imageQuality ?? (options.imageUrl ? 'low' : 'none'),
    textLength: words < 16 ? 'short' : words < 40 ? 'medium' : 'long',
    transitionGroup: groups[type] ?? type,
    phoneUrl:
      options.phoneUrl ?? (phonePath ? new URL(phonePath, config.PUBLIC_APP_URL).href : null),
  });
}

export async function screenRotation(screen: ScreenData, speed: Speed = 'normal') {
  const read = <T>(section: { status: string; data?: T }) =>
    section.status === 'ok' || section.status === 'stale' ? section.data : undefined;
  const news = read(screen.sections.news);
  const headlines = (news?.lead ? [news.lead, ...news.headlines] : (news?.headlines ?? []))
    .filter((item, index, list) => list.findIndex(({ id }) => item.id === id) === index)
    .slice(0, 10);
  const events = (read(screen.sections.map)?.events ?? news?.events ?? []).slice(0, 6);
  const media = await findDisplayImages(headlines.map(({ imageUrl }) => imageUrl));
  let previous: string | null = null;
  return [
    ...headlines.map((article) => {
      const current = media(article.imageUrl);
      const duplicate = adjacentImage(previous, current?.fingerprint ?? null);
      previous = duplicate ? null : (current?.fingerprint ?? null);
      return {
        id: article.id,
        type: 'news' as const,
        ...sceneMeta('news', article, speed, {
          phoneUrl: article.url,
          imageUrl: article.imageUrl,
          media: duplicate ? undefined : current,
        }),
      };
    }),
    ...events.map((event) => ({
      id: event.id,
      type: 'world-event' as const,
      ...sceneMeta('world-event', event, speed),
    })),
  ];
}
