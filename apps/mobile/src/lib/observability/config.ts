import * as Application from 'expo-application';
import Constants from 'expo-constants';
import { Platform } from 'react-native';

export type AppEnvironment = 'development' | 'staging' | 'production';

export const SENTRY_DSN = process.env.EXPO_PUBLIC_SENTRY_DSN || undefined;
export const POSTHOG_KEY = process.env.EXPO_PUBLIC_POSTHOG_KEY || undefined;
/** PostHog EU cloud (ENG-9). */
export const POSTHOG_HOST = process.env.EXPO_PUBLIC_POSTHOG_HOST || 'https://eu.i.posthog.com';

const configured = process.env.EXPO_PUBLIC_APP_ENV;
export const ENVIRONMENT: AppEnvironment =
  configured === 'staging' || configured === 'production' || configured === 'development'
    ? configured
    : __DEV__
      ? 'development'
      : 'production';

export const APP_VERSION = Application.nativeApplicationVersion ?? Constants.expoConfig?.version ?? '0.0.0';
export const APP_BUILD = Application.nativeBuildVersion ?? '0';

/** ENG-1: app version + build; matches the release the Sentry Expo plugin uploads source maps for. */
export const RELEASE = `${Application.applicationId ?? 'app.heartflint.mobile'}@${APP_VERSION}+${APP_BUILD}`;

export const PLATFORM: 'ios' | 'android' = Platform.OS === 'android' ? 'android' : 'ios';
