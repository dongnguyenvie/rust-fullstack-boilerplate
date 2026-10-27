import type { DeviceInput } from '@/graphql';
import { getClientInfo } from '@/core/session';

/** The device every sign-in registers (ACC-33). */
export function deviceInput(): DeviceInput {
  const info = getClientInfo();
  return {
    deviceId: info.deviceId,
    platform: info.platform,
    appVersion: info.appVersion,
    deviceName: info.deviceName,
  };
}
