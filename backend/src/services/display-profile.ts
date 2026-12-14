import type { Device, Prisma } from '@prisma/client';
import type { z } from 'zod';
import { deviceProfile } from '../api/remote-display.js';
import { displaySettingsSchema, type DisplaySettings } from '../api/device-types.js';
import type { PreferencesDocument } from '../api/preferences-types.js';
import { db } from '../db/client.js';
import { topicSchema } from '../validation.js';
import { getPreferences } from './preferences.js';
import type { panelSchema } from '../validation.js';

export type DisplayProfile = z.infer<typeof deviceProfile>;
const panels: Partial<
  Record<DisplaySettings['scenes'][number]['type'], z.infer<typeof panelSchema>>
> = {
  news: 'news',
  weather: 'weather',
  electricity: 'electricity',
  'electricity-week': 'electricity',
  markets: 'markets',
  'world-event': 'map',
  baltic: 'baltic',
  transport: 'transport',
  digest: 'digest',
  signals: 'signals',
};

const hardwareSettings = (settings: DisplaySettings) => ({
  scenes: settings.scenes,
  sceneOrder: settings.sceneOrder,
  dayBrightness: settings.dayBrightness,
  nightMode: settings.nightMode,
});

export function defaultDeviceProfile(settings: DisplaySettings, preferences: PreferencesDocument) {
  const { languages: _languages, ...news } = preferences.news;
  return deviceProfile.parse({
    ...hardwareSettings(settings),
    scenes: settings.scenes.map((scene) => {
      const panel = panels[scene.type];
      return {
        ...scene,
        enabled: scene.enabled && (!panel || preferences.features.enabled.includes(panel)),
      };
    }),
    speed: 'normal',
    news,
    markets: { watchlist: preferences.watchlist, heatmaps: { baltic: true, us: true, eu: true } },
    transport: {
      favourites: preferences.transport.favouriteStops.slice(0, 25).map((stopId) => ({ stopId })),
    },
    weather: { cityId: preferences.city.id },
    clockStyle: 'splitflap',
    theme: preferences.display.theme,
  });
}

export async function currentDeviceProfile(
  device: Device,
  client: Pick<Prisma.TransactionClient, 'preferences'> = db,
) {
  const settings = displaySettingsSchema.parse(device.settings);
  if (device.remoteProfile)
    return deviceProfile.parse({
      ...deviceProfile.parse(device.remoteProfile),
      ...hardwareSettings(settings),
    });
  return defaultDeviceProfile(settings, await getPreferences(device.ownerId ?? undefined, client));
}

export async function deviceDataPreferences(
  device: Device,
  account: PreferencesDocument,
): Promise<PreferencesDocument> {
  if (!device.remoteProfile) return account;
  const profile = deviceProfile.parse(device.remoteProfile);
  const city = await db.city.findUnique({ where: { id: profile.weather.cityId } });
  const watchlist = profile.markets.watchlist;
  const favouriteStops = [...new Set(profile.transport.favourites.map(({ stopId }) => stopId))];
  return {
    ...account,
    city: city ?? account.city,
    sources: profile.news.sources,
    topics: profile.news.categories.flatMap((name) => {
      const topic = topicSchema.safeParse(name);
      return topic.success ? [topic.data] : [];
    }),
    news: { ...account.news, ...profile.news },
    watchlist,
    markets: { ...account.markets, watchlist },
    transport: { favouriteStops },
    display: { ...account.display, theme: profile.theme },
  };
}
