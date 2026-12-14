import {
  getApiV1MeDevices,
  getApiV1MeDevicesById,
  getApiV1MeDevicesByIdCommandsByActionId,
  getApiV1MeSetupNext,
  getApiV1SetupByToken,
  patchApiV1MeDevicesById,
  postApiV1MeDevicesByIdCommandsByCommand,
  postApiV1MeDevicesByIdHistoryByChangeIdRestore,
  postApiV1MeDevicesByIdRotationByTrialIdConfirm,
  postApiV1SetupByCode,
  postApiV1SetupClaim,
  postApiV1SetupDraft,
  type GetApiV1MeDevicesByIdResponse,
  type GetApiV1SetupByTokenResponse,
} from '@hommik/api-client';
import { hommik as c } from './client';

/** Phone setup (contract v39) and the owner's device settings (v40, v41). Named imports keep small entries small. */
export type SetupDetails = GetApiV1SetupByTokenResponse;
export type DeviceDetail = GetApiV1MeDevicesByIdResponse;
export type RotationTrial = NonNullable<DeviceDetail['rotationTrial']>;
export type Rotation = { orientation: RotationTrial['orientation']; rotationDegrees: RotationTrial['rotationDegrees'] };
type DevicePatch = NonNullable<Parameters<typeof patchApiV1MeDevicesById>[1]>['body'];
export type DeviceCommand = 'identify' | 'restart' | 'wifi-setup' | 'unpair' | 'factory-reset';

const path = (id: string) => ({ params: { path: { id } } });

export const setupApi = {
  /** Opens a setup link: the display's details and the phone cookie that holds this phone's claim lock. */
  details: (token: string) => getApiV1SetupByToken(c, { params: { path: { token } } }),
  byCode: (shortCode: string) => postApiV1SetupByCode(c, { body: { shortCode } }),
  claim: (copyFromDeviceId: string | null) => postApiV1SetupClaim(c, { body: copyFromDeviceId ? { copyFromDeviceId } : {} }),
  /** A registration draft linked to the display this phone is setting up (contract v45). */
  draft: () => postApiV1SetupDraft(c, { body: {} }),
  next: () => getApiV1MeSetupNext(c),
};

export const deviceApi = {
  list: () => getApiV1MeDevices(c),
  get: (id: string) => getApiV1MeDevicesById(c, path(id)),
  update: (id: string, body: DevicePatch) => patchApiV1MeDevicesById(c, { ...path(id), body }),
  confirmRotation: (id: string, trialId: string) =>
    postApiV1MeDevicesByIdRotationByTrialIdConfirm(c, { params: { path: { id, trialId } }, body: {} }),
  command: (id: string, command: DeviceCommand, confirmationId?: string) =>
    postApiV1MeDevicesByIdCommandsByCommand(c, { params: { path: { id, command } }, body: confirmationId ? { confirmationId } : {} }),
  commandState: (id: string, actionId: string) => getApiV1MeDevicesByIdCommandsByActionId(c, { params: { path: { id, actionId } } }),
  restore: (id: string, changeId: string) =>
    postApiV1MeDevicesByIdHistoryByChangeIdRestore(c, { params: { path: { id, changeId } }, body: {} }),
};
