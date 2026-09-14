import * as Application from 'expo-application';
import Constants from 'expo-constants';
import { randomUUID } from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const DEVICE_ID_KEY = 'hf.deviceId';

let deviceId: string | null = null;

/** Stable per-install device id (ACC-33): generated on first launch, kept in the secure store. */
export async function loadDeviceId(): Promise<string> {
  if (deviceId) return deviceId;
  const saved = await SecureStore.getItemAsync(DEVICE_ID_KEY);
  if (saved) {
    deviceId = saved;
  } else {
    deviceId = randomUUID();
    await SecureStore.setItemAsync(DEVICE_ID_KEY, deviceId);
  }
  return deviceId;
}

export type ClientInfo = {
  deviceId: string;
  platform: 'ios' | 'android';
  appVersion: string;
  deviceName: string | null;
};

/** Device fields sent with sign-in calls; requires `loadDeviceId()` to have resolved. */
export function getClientInfo(): ClientInfo {
  if (!deviceId) throw new Error('Device id not loaded yet');
  return {
    deviceId,
    platform: Platform.OS === 'android' ? 'android' : 'ios',
    appVersion: Application.nativeApplicationVersion ?? Constants.expoConfig?.version ?? '0.0.0',
    deviceName: Constants.deviceName ?? null,
  };
}

/** Headers every API call carries (HTTP and WebSocket); M6 force-update reads them. */
export function getClientHeaders(): Record<string, string> {
  const info = getClientInfo();
  return { 'x-device-id': info.deviceId, 'x-platform': info.platform, 'x-app-version': info.appVersion };
}
