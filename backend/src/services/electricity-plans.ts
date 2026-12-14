import { invalidateDeviceFeeds } from './device-feed-updates.js';
export async function invalidateElectricityPlans(
  reason: 'electricity' | 'forecast' = 'electricity',
) {
  await invalidateDeviceFeeds(reason);
}
