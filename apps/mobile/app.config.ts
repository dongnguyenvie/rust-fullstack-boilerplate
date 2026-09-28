import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * Extends app.json with plugins that need env values. Google Sign-In on iOS registers the
 * reversed iOS client id as a URL scheme (`com.googleusercontent.apps.<id>`); Facebook login needs its config plugin.
 */
export default ({ config }: ConfigContext): ExpoConfig => {
  const iosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;
  const iosUrlScheme = iosClientId ? iosClientId.split('.').reverse().join('.') : undefined;
  const facebookAppId = process.env.EXPO_PUBLIC_FACEBOOK_APP_ID;
  return {
    ...config,
    name: config.name ?? 'Heart Flint',
    slug: config.slug ?? 'heart-flint',
    // getExpoPushTokenAsync needs the EAS project id (NTF-7).
    extra: { ...config.extra, eas: { ...config.extra?.eas, projectId: process.env.EAS_PROJECT_ID ?? config.extra?.eas?.projectId } },
    plugins: [
      ...(config.plugins ?? []),
      ...(iosUrlScheme ? [['@react-native-google-signin/google-signin', { iosUrlScheme }] as [string, unknown]] : []),
      // Facebook login (ACC-177): registers `fb<appId>` as a URL scheme and the app id / client token in the native config.
      ...(facebookAppId
        ? [
            [
              'react-native-fbsdk-next',
              {
                appID: facebookAppId,
                clientToken: process.env.EXPO_PUBLIC_FACEBOOK_CLIENT_TOKEN ?? '',
                displayName: 'Heart Flint',
                scheme: `fb${facebookAppId}`,
                isAutoInitEnabled: false,
                autoLogAppEventsEnabled: false,
                advertiserIDCollectionEnabled: false,
              },
            ] as [string, unknown],
          ]
        : []),
    ],
  };
};
