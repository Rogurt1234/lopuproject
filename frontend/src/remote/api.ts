import {
  getApiV1RByToken,
  getApiV1RemoteByDeviceId,
  patchApiV1RemoteByDeviceIdProfile,
  postApiV1RemoteByDeviceIdUndo,
  type GetApiV1RByTokenResponse,
  type GetApiV1RemoteByDeviceIdResponse,
  type PatchApiV1RemoteByDeviceIdProfileResponse,
} from '@hommik/api-client';
import { hommik as c } from '../api/client';

/** The phone remote (contract v40): opened by the corner QR, then read and changed with the device-scoped cookie. */
export type RemoteOpening = GetApiV1RByTokenResponse;
export type RemoteState = GetApiV1RemoteByDeviceIdResponse;
export type DisplayProfile = RemoteState['profile'];
export type ProfileChange = PatchApiV1RemoteByDeviceIdProfileResponse['change'];
export type ProfilePatch = NonNullable<Parameters<typeof patchApiV1RemoteByDeviceIdProfile>[1]>['body'];
export type SceneType = DisplayProfile['scenes'][number]['type'];

const device = (deviceId: string) => ({ params: { path: { deviceId } } });

export const remoteApi = {
  open: (token: string) => getApiV1RByToken(c, { params: { path: { token } } }),
  state: (deviceId: string) => getApiV1RemoteByDeviceId(c, device(deviceId)),
  change: (deviceId: string, body: ProfilePatch) => patchApiV1RemoteByDeviceIdProfile(c, { ...device(deviceId), body }),
  undo: (deviceId: string) => postApiV1RemoteByDeviceIdUndo(c, { ...device(deviceId), body: {} }),
};
