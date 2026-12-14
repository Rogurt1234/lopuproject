import type { Request } from 'express';
import { getPreferences } from './preferences.js';
import type { EnergySettings } from '../api/energy-types.js';
const requests = new WeakMap<Request, ReturnType<typeof getPreferences>>();
export function requestPreferences(req: Request) {
  const userId = req.user?.id ?? req.device?.ownerId;
  if (!userId) return Promise.resolve(undefined);
  let result = requests.get(req);
  if (!result) {
    result = getPreferences(userId);
    requests.set(req, result);
  }
  return result;
}
export async function requestEnergy(req: Request): Promise<EnergySettings | undefined> {
  const preferences = await requestPreferences(req);
  if (!preferences) return;
  const { paysForElectricity: _, ...energy } = preferences.energy;
  return energy;
}
