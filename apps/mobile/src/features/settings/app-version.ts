import * as Application from 'expo-application';
import Constants from 'expo-constants';

/** "1.2.0 (34)": store version and build number, shown at the bottom of Settings. */
export function appVersionLabel(): string {
  const version = Application.nativeApplicationVersion ?? Constants.expoConfig?.version ?? '0.0.0';
  const build = Application.nativeBuildVersion;
  return build ? `${version} (${build})` : version;
}
