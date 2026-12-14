export const MARKETS_PATH = '/turud';

export const stockPath = (symbol: string) => `${MARKETS_PATH}/${encodeURIComponent(symbol)}`;
