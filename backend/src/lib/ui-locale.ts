import type { Request, Response } from 'express';
import { z } from 'zod';
import { requestContext } from './request-context.js';

export const UI_LOCALES = ['et', 'en'] as const;
export const uiLocaleSchema = z.enum(UI_LOCALES);
export type UiLocale = z.infer<typeof uiLocaleSchema>;
export const uiTextSchema = z
  .object({
    et: z.string().min(1),
    en: z.string().min(1),
  })
  .strict();

function headerLocale(header: string | undefined) {
  return header
    ?.slice(0, 1000)
    .split(',')
    .map((part, order) => {
      const [tag, ...options] = part.trim().split(';');
      const quality = options.find((option) => option.trim().startsWith('q='));
      const weight = quality ? Number(quality.trim().slice(2)) : 1;
      const locale = uiLocaleSchema.safeParse(tag?.toLowerCase().split('-')[0]).data;
      return { locale, weight, order };
    })
    .filter((row) => row.locale && Number.isFinite(row.weight) && row.weight > 0 && row.weight <= 1)
    .sort((a, b) => b.weight - a.weight || a.order - b.order)[0]?.locale;
}

export function requestUiLocale(req: Request, res?: Response): UiLocale {
  return (
    requestContext.getStore()?.locale ??
    uiLocaleSchema.safeParse(req.query.lang).data ??
    uiLocaleSchema.safeParse(req.query.language).data ??
    uiLocaleSchema.safeParse(
      res?.locals.uiLocale ?? res?.locals.formatLanguage ?? res?.locals.language,
    ).data ??
    headerLocale(req.headers['accept-language']) ??
    'et'
  );
}
