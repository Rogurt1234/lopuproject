import type { Language } from '../lib/localization.js';

const rows: [string, string, string, string, string, string?][] = [
  ['EFT1T', 'EfTEN Real Estate Fund', 'TLN', 'EUR', 'stock'],
  ['HAE1T', 'Harju Elekter Group', 'TLN', 'EUR', 'stock'],
  ['INF1T', 'Infortar', 'TLN', 'EUR', 'stock'],
  ['LVN1T', 'Liven', 'TLN', 'EUR', 'stock'],
  ['NCN1T', 'Nordecon', 'TLN', 'EUR', 'stock'],
  ['PKG1T', 'Pro Kapital Grupp', 'TLN', 'EUR', 'stock'],
  ['TVE1T', 'Tallinna Vesi', 'TLN', 'EUR', 'stock'],
  ['TAL1T', 'Tallink Grupp', 'TLN', 'EUR', 'stock'],
  ['LHV1T', 'LHV Group', 'TLN', 'EUR', 'stock'],
  ['CPA1T', 'Coop Pank', 'TLN', 'EUR', 'stock'],
  ['TKM1T', 'TKM Grupp', 'TLN', 'EUR', 'stock'],
  ['MRK1T', 'Merko Ehitus', 'TLN', 'EUR', 'stock'],
  ['SFG1T', 'Silvano Fashion Group', 'TLN', 'EUR', 'stock'],
  ['TSM1T', 'Tallinna Sadam', 'TLN', 'EUR', 'stock'],
  ['HPR1T', 'Hepsor', 'TLN', 'EUR', 'stock'],
  ['ARC1T', 'Arco Vara', 'TLN', 'EUR', 'stock'],
  ['DGR1T', 'DelfinGroup', 'RIG', 'EUR', 'stock'],
  ['GRG1L', 'Grigeo Group', 'VLN', 'EUR', 'stock'],
  ['APG1L', 'Apranga', 'VLN', 'EUR', 'stock'],
  ['IGN1L', 'Ignitis Group', 'VLN', 'EUR', 'stock'],
  ['SAB1L', 'Artea bankas', 'VLN', 'EUR', 'stock', 'ROE1L'],
  ['VLP1L', 'Vilvi Group', 'VLN', 'EUR', 'stock'],
  ['TEL1L', 'Telia Lietuva', 'VLN', 'EUR', 'stock'],
  ['AAPL', 'Apple Inc.', 'NASDAQ', 'USD', 'stock'],
  ['MSFT', 'Microsoft Corporation', 'NASDAQ', 'USD', 'stock'],
  ['NVDA', 'NVIDIA Corporation', 'NASDAQ', 'USD', 'stock'],
  ['GOOGL', 'Alphabet Inc.', 'NASDAQ', 'USD', 'stock'],
  ['AMZN', 'Amazon.com Inc.', 'NASDAQ', 'USD', 'stock'],
  ['META', 'Meta Platforms Inc.', 'NASDAQ', 'USD', 'stock'],
  ['TSLA', 'Tesla Inc.', 'NASDAQ', 'USD', 'stock'],
  ['IBM', 'International Business Machines', 'NYSE', 'USD', 'stock'],
  ['JPM', 'JPMorgan Chase', 'NYSE', 'USD', 'stock'],
  ['V', 'Visa Inc.', 'NYSE', 'USD', 'stock'],
  ['SAP.DE', 'SAP SE', 'XETRA', 'EUR', 'stock'],
  ['ASML.AS', 'ASML Holding', 'AMS', 'EUR', 'stock'],
  ['SIE.DE', 'Siemens AG', 'XETRA', 'EUR', 'stock'],
  ['MC.PA', 'LVMH', 'PAR', 'EUR', 'stock'],
  ['SPY', 'SPDR S&P 500 ETF', 'NYSEARCA', 'USD', 'etf'],
  ['QQQ', 'Invesco QQQ Trust', 'NASDAQ', 'USD', 'etf'],
  ['^GSPC', 'S&P 500', 'SNP', 'USD', 'index'],
  ['^NDX', 'Nasdaq 100', 'NASDAQ', 'USD', 'index'],
  ['^GDAXI', 'DAX', 'XETRA', 'EUR', 'index'],
  ['BTC', 'Bitcoin', 'CRYPTO', 'EUR', 'crypto', 'BTC-USD'],
  ['ETH', 'Ethereum', 'CRYPTO', 'EUR', 'crypto', 'ETH-USD'],
  ['SOL', 'Solana', 'CRYPTO', 'EUR', 'crypto', 'SOL-USD'],
  ['GOLD', 'Gold futures', 'COMEX', 'USD', 'commodity', 'GC=F'],
  ['BRENT', 'Brent crude futures', 'ICE', 'USD', 'commodity', 'BZ=F'],
];
export const INSTRUMENTS = rows.map(
  ([original, name, exchange, currency, kind, originalProvider]) => {
    const symbol = original === 'DGR1T' ? 'DGR1R' : original === 'SAB1L' ? 'ROE1L' : original;
    const providerSymbol =
      (kind === 'stock' && ['TLN', 'RIG', 'VLN'].includes(exchange)
        ? undefined
        : originalProvider) ??
      (exchange === 'TLN'
        ? symbol + '.TL'
        : exchange === 'RIG'
          ? symbol + '.RG'
          : exchange === 'VLN'
            ? symbol + '.VS'
            : symbol);
    return { symbol, name, exchange, currency, kind, providerSymbol, active: true };
  },
);

const estonianInstrumentNames: Record<string, string> = {
  BRENT: 'Brenti toornafta futuur',
  GOLD: 'Kulla futuur',
};

export function localizedInstrument<T extends { symbol: string; name: string }>(
  instrument: T,
  language: Language,
): T {
  const name = language === 'et' ? estonianInstrumentNames[instrument.symbol] : undefined;
  return name ? { ...instrument, name } : instrument;
}
