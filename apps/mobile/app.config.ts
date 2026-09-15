import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * Extends app.json with plugins that need env values. Google Sign-In on iOS registers the
 * reversed iOS client id as a URL scheme (`com.googleusercontent.apps.<id>`).
 */
export default ({ config }: ConfigContext): ExpoConfig => {
  const iosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;
  const iosUrlScheme = iosClientId ? iosClientId.split('.').reverse().join('.') : undefined;
  return {
    ...config,
    name: config.name ?? 'Heart Flint',
    slug: config.slug ?? 'heart-flint',
    plugins: [
      ...(config.plugins ?? []),
      ...(iosUrlScheme ? [['@react-native-google-signin/google-signin', { iosUrlScheme }] as [string, unknown]] : []),
    ],
  };
};
