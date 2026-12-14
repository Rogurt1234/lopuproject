import type { Request, Response } from 'express';
import { z } from 'zod';
import { CATEGORY_LABELS } from './news-categories.js';
import errorCodes from './error-codes.json' with { type: 'json' };
import { ADMIN_ERROR_TEXT } from './admin-localization.js';
import extraInput from './ui-extra.json' with { type: 'json' };
import { UI_LOCALES, uiTextSchema, requestUiLocale, type UiLocale } from './ui-locale.js';
import { wantsCanonical } from '../api/conventions/negotiation.js';
import { dataLabelMessages } from './ui-data.js';
import { capabilityUiMessages } from './capability-text.js';
import inputSpecification from '../api/conventions/inputs.json' with { type: 'json' };
import { interfaceCopyMessages } from './interface-copy.js';
export const languageSchema = z.enum(['et', 'en']);
export type Language = z.infer<typeof languageSchema>;
type Text = readonly [string, string];
export function localizedCity<T extends { id: string; name: string }>(
  city: T,
  _language: Language,
): T {
  return city;
}
const statuses: Record<number, Text> = {
  400: ['Kontrolli päringu andmeid.', 'Check the request parameters.'],
  401: ['Palun logi sisse.', 'Please sign in.'],
  403: ['Selleks toiminguks puudub õigus.', 'This action is not permitted.'],
  404: ['Andmeid ei leitud.', 'The requested record was not found.'],
  409: ['Andmed on muutunud; laadi need uuesti.', 'The data changed; reload it.'],
  413: ['Päringu sisu on liiga suur.', 'The request body is too large.'],
  429: ['Liiga palju päringuid. Proovi hiljem uuesti.', 'Too many requests. Try again later.'],
  503: ['Andmeallikas pole praegu saadaval.', 'The data provider is currently unavailable.'],
  500: ['Tekkis ootamatu viga.', 'An unexpected error occurred.'],
};
const specific: Record<string, Text> = {
  ...ADMIN_ERROR_TEXT,
  FEATURE_REMOVED: ['See funktsioon on eemaldatud.', 'This feature has been removed.'],
  AUTH_REQUIRED: statuses[401]!,
  FORBIDDEN: statuses[403]!,
  VALIDATION_ERROR: statuses[400]!,
  RATE_LIMITED: statuses[429]!,
  UPSTREAM_UNAVAILABLE: statuses[503]!,
  INTERNAL_ERROR: statuses[500]!,
  INVALID_CREDENTIALS: ['E-post või parool on vale.', 'Incorrect email or password.'],
  EMAIL_EXISTS: [
    'Selle e-postiga konto on juba olemas.',
    'An account with this email already exists.',
  ],
  EMAIL_NOT_VERIFIED: ['Kinnita esmalt oma e-post.', 'Verify your email first.'],
  CITY_NOT_FOUND: ['Tundmatu linn.', 'Unknown city.'],
  STOP_NOT_FOUND: ['Tundmatu peatus.', 'Unknown stop.'],
  INVALID_JSON: ['Päringu sisu peab olema korrektne JSON.', 'Request body must be valid JSON.'],
  INVALID_SOURCE: ['Vali aktiivne uudisteallikas.', 'Choose an active news source.'],
  FEED_CHANGED: ['Esitusloend muutus. Laadi uuesti.', 'The playlist changed. Reload it.'],
  PRIVATE_CONTEXT_CHANGED: [
    'Jagatud sisu õigused muutusid. Laadi uuesti.',
    'Shared-content permissions changed. Reload it.',
  ],
  DEVICE_UNPAIRED: ['Seo ekraan esmalt oma kontoga.', 'Pair the display with your account first.'],
  ENCRYPTION_NOT_CONFIGURED: [
    'Ühenduste krüptimine pole seadistatud.',
    'Integration encryption is not configured.',
  ],
  MARKET_PROVIDER_DISABLED: [
    'See turuandmete pakkuja pole lubatud.',
    'This market-data provider is disabled.',
  ],
  MARKET_DISPLAY_LICENSE_REQUIRED: [
    'Turuandmete kuvamiseks puudub litsents.',
    'A market-data display licence is required.',
  ],
  NEWS_CURSOR_EXPIRED: [
    'Uudiste loend muutus. Värskenda esimest lehte.',
    'The news list changed. Refresh its first page.',
  ],
};
const owned: Record<string, Text> = {
  'status.online': ['Võrgus', 'Online'],
  'status.offline': ['Võrguühendus puudub', 'Offline'],
  'status.stale': ['Vananenud andmed', 'Stale data'],
  'status.unavailable': ['Pole saadaval', 'Unavailable'],
  'status.loading': ['Laadimine', 'Loading'],
  'weather.unknown': ['Teadmata', 'Unknown'],
  'price.official': ['Avaldatud hind', 'Official price'],
  'price.forecast': ['Prognoos', 'Forecast'],
  'price.final': ['Lõpphind', 'Final price'],
  'price.uncertain': ['Prognoos on ebakindel', 'The forecast is uncertain'],
  'price.day': ['Päev', 'Day'],
  'price.night': ['Öö', 'Night'],
  'energy.energy': ['Energia', 'Energy'],
  'energy.sellerMargin': ['Müüja marginaal', 'Seller margin'],
  'energy.network': ['Võrgutasu', 'Network fee'],
  'energy.renewable': ['Taastuvenergia tasu', 'Renewable energy fee'],
  'energy.supplySecurity': ['Varustuskindluse tasu', 'Security of supply fee'],
  'energy.balancing': ['Tasakaalustamisvõimsuse tasu', 'Balancing capacity fee'],
  'energy.excise': ['Elektriaktsiis', 'Electricity excise'],
  'energy.vat': ['Käibemaks', 'VAT'],
  'energy.monthly': ['Kuutasu', 'Monthly fee'],
  'automation.AUTO': ['Automaatne', 'Automatic'],
  'automation.ON': ['Sees', 'On'],
  'automation.OFF': ['Väljas', 'Off'],
  'automation.tentative': ['Esialgne plaan', 'Tentative plan'],
  'automation.manual': ['Käsitsi juhtimine', 'Manual override'],
  'transport.static': ['Sõiduplaan', 'Timetable'],
  'transport.realtime': ['Reaalajas', 'Realtime'],
  'transport.departures': ['Väljumised', 'Departures'],
  'transport.arrivals': ['Saabumised', 'Arrivals'],
  'transport.capacityUnavailable': ['Kohtade saadavus teadmata', 'Capacity unavailable'],
  'connector.normal': ['Tavapärane', 'Normal'],
  'connector.reduced': ['Piiratud', 'Reduced'],
  'connector.outage': ['Katkestus', 'Outage'],
  'alert.severity': ['Tõsidus', 'Severity'],
  'alert.electricity': ['Elektrihinna teavitus', 'Electricity price alert'],
  'alert.aurora': ['Virmaliste Kp-teavitus', 'Aurora Kp alert'],
  'notification.read': ['Loetud', 'Read'],
  'notification.unread': ['Lugemata', 'Unread'],
  'calendar.agenda': ['Päevakava', 'Agenda'],
  'calendar.allDay': ['Kogu päev', 'All day'],
  'data.noSample': ['Näidis puudub', 'Sample unavailable'],
};
const index = (language: Language) => (language === 'et' ? 0 : 1);
export function message(key: string, language: Language) {
  return (
    owned[key]?.[index(language)] ??
    specific[key.replace(/^error\./, '')]?.[index(language)] ??
    statuses[500]![index(language)]
  );
}
export function errorText(code: string, status: number, original: string, language: Language) {
  return (
    specific[code]?.[index(language)] ??
    (language === 'en' ? original : (statuses[status] ?? statuses[500])![index(language)])
  );
}
export function requestLanguage(req: Request, res?: Response): Language {
  const query = languageSchema.safeParse(req.query.language);
  if (query.success) return query.data;
  const account = languageSchema.safeParse(res?.locals.language);
  if (account.success) return account.data;
  const header = req.headers['accept-language']
    ?.slice(0, 200)
    .split(',')
    .map((part) => part.trim().split(';')[0]?.split('-')[0])
    .find((part) => languageSchema.safeParse(part).success);
  return languageSchema.safeParse(header).data ?? 'et';
}
export function localizationCatalog(language: Language) {
  const messages: Record<string, string> = Object.fromEntries(
    Object.entries(owned).map(([key, value]) => [key, value[index(language)]]),
  );
  for (const [code, status] of Object.entries(errorCodes))
    messages['error.' + code] =
      specific[code]?.[index(language)] ?? (statuses[status] ?? statuses[500])![index(language)];
  for (const [code, value] of Object.entries(CATEGORY_LABELS))
    messages['category.' + code] = value[index(language)];
  return { language, messages, updatedAt: new Date().toISOString(), stale: false as const };
}
const extra = z
  .object({ special: z.record(z.string(), uiTextSchema) })
  .strict()
  .parse(extraInput);
const interfaceCatalogues = new Map<UiLocale, Record<string, string>>();
export function uiCatalogueMessages(locale: UiLocale): Record<string, string> {
  const cached = interfaceCatalogues.get(locale);
  if (cached) return { ...cached };
  const messages: Record<string, string> = { ...localizationCatalog(locale).messages };
  for (const [key, values] of Object.entries(extra.special)) messages[key] = values[locale]!;
  Object.assign(messages, dataLabelMessages(locale));
  Object.assign(messages, capabilityUiMessages(locale));
  messages['error.' + inputSpecification.error.code] = inputSpecification.error.messages[locale];
  for (const [key, text] of Object.entries(interfaceCopyMessages(locale))) {
    if (Object.hasOwn(messages, key)) throw new Error('Duplicate interface message key: ' + key);
    messages[key] = text;
  }
  interfaceCatalogues.set(locale, messages);
  return { ...messages };
}
export function assertUiCatalogues() {
  const keys = Object.keys(uiCatalogueMessages('et')).sort();
  for (const locale of UI_LOCALES) {
    const messages = uiCatalogueMessages(locale);
    if (
      JSON.stringify(Object.keys(messages).sort()) !== JSON.stringify(keys) ||
      Object.values(messages).some((value) => typeof value !== 'string' || !value.trim())
    )
      throw new Error('Missing interface translations: ' + locale);
  }
  return { locales: UI_LOCALES.length, keys: keys.length };
}
export function uiErrorText(code: string, original: string, locale: UiLocale) {
  for (const values of Object.values(extra.special))
    if (Object.values(values).includes(original)) return values[locale]!;
  const messages = uiCatalogueMessages(locale);
  return messages['error.' + code] ?? messages['error.INTERNAL_ERROR']!;
}
export function localizeErrorBody(body: unknown, req: Request, res: Response): unknown {
  if (res.statusCode < 400 || !body || typeof body !== 'object' || !('error' in body)) return body;
  const error = body.error;
  if (
    !error ||
    typeof error !== 'object' ||
    !('code' in error) ||
    !('message' in error) ||
    typeof error.code !== 'string' ||
    typeof error.message !== 'string'
  )
    return body;
  return {
    ...body,
    error: {
      ...error,
      message: wantsCanonical(req)
        ? uiErrorText(error.code, error.message, requestUiLocale(req, res))
        : errorText(error.code, res.statusCode, error.message, requestLanguage(req, res)),
    },
  };
}
