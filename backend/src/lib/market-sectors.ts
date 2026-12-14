export const SECTORS = {
  financials: { et: 'Finantssektor', en: 'Financials' },
  technology: { et: 'Tehnoloogia', en: 'Technology' },
  industrials: { et: 'Tööstus', en: 'Industrials' },
  utilities: { et: 'Kommunaalteenused', en: 'Utilities' },
  'consumer-staples': {
    et: 'Igapäevakaubad',
    en: 'Consumer Staples',
  },
  'consumer-discretionary': {
    et: 'Kestvuskaubad',
    en: 'Consumer Discretionary',
  },
  'communication-services': {
    et: 'Sideteenused',
    en: 'Communication Services',
  },
  'health-care': { et: 'Tervishoid', en: 'Health Care' },
  energy: { et: 'Energia', en: 'Energy' },
  materials: { et: 'Materjalid', en: 'Materials' },
  'real-estate': { et: 'Kinnisvara', en: 'Real Estate' },
  other: { et: 'Muu', en: 'Other' },
} as const;
export type SectorLanguage = 'et' | 'en';
const aliases: Record<string, keyof typeof SECTORS> = {
  finance: 'financials',
  'financial services': 'financials',
  banking: 'financials',
  banks: 'financials',
  bank: 'financials',
  'information technology': 'technology',
  software: 'technology',
  semiconductors: 'technology',
  healthcare: 'health-care',
  'health technology': 'health-care',
  'real estate': 'real-estate',
  retail: 'consumer-discretionary',
  'consumer cyclical': 'consumer-discretionary',
  'consumer defensive': 'consumer-staples',
  'basic materials': 'materials',
  telecommunications: 'communication-services',
};
export function localizedSector(raw: string, language: SectorLanguage) {
  const name = raw.trim().toLowerCase().replace(/[-_]/g, ' '),
    sectorId = Object.keys(SECTORS).find((id) => id.replaceAll('-', ' ') === name) as
      | keyof typeof SECTORS
      | undefined;
  const id = sectorId ?? aliases[name] ?? 'other',
    sectorNames = SECTORS[id];
  return { sectorId: id, sectorNames, sector: sectorNames[language] };
}
