import { assertFeatureRule } from './index.js';

export async function assertProviderAllowed(value: string) {
  const { hostname, pathname } = new URL(value);
  const key =
    hostname === 'api.tartunlp.ai' && pathname.startsWith('/text-to-speech/')
      ? 'integration.tartunlp-tts'
      : hostname === 'api.tartunlp.ai'
        ? 'integration.tartunlp-translation'
        : hostname === 'finnhub.io' || hostname.endsWith('.finnhub.io')
          ? 'integration.finnhub'
          : hostname === 'www.alphavantage.co' || hostname === 'alphavantage.co'
            ? 'integration.alpha-vantage'
            : hostname === 'api.twelvedata.com'
              ? 'integration.twelve-data'
              : hostname === 'firms.modaps.eosdis.nasa.gov'
                ? 'integration.firms'
                : hostname === 'opensky-network.org' || hostname.endsWith('.opensky-network.org')
                  ? 'integration.opensky'
                  : hostname === 'web-api.tp.entsoe.eu' || hostname === 'transparency.entsoe.eu'
                    ? 'integration.entsoe'
                    : hostname === 'data.fingrid.fi' || hostname === 'api.fingrid.fi'
                      ? 'integration.fingrid'
                      : hostname === 'oauth2.googleapis.com' ||
                          hostname === 'calendar.google.com' ||
                          ((hostname === 'www.googleapis.com' || hostname === 'googleapis.com') &&
                            pathname.startsWith('/calendar/'))
                        ? 'integration.google-calendar'
                        : hostname === 'graph.microsoft.com' ||
                            hostname === 'login.microsoftonline.com'
                          ? 'integration.outlook-calendar'
                          : null;
  if (key) await assertFeatureRule(key);
}
