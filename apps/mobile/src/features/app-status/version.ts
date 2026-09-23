import * as Application from 'expo-application';
import Constants from 'expo-constants';
import { Platform } from 'react-native';
import type { DevicePlatform } from '@/graphql/graphql';

/** Store version the server compares against `minVersion` / `recommendedVersion` (APP-24). */
export function currentAppVersion(): string {
  return Application.nativeApplicationVersion ?? Constants.expoConfig?.version ?? '0.0.0';
}

export function currentPlatform(): DevicePlatform {
  return Platform.OS === 'android' ? 'ANDROID' : 'IOS';
}
