import { Linking } from 'react-native';

/** Opens the store page the API sent (`storeUrl`); a missing or broken URL does nothing. */
export function openStore(storeUrl: string | null) {
  if (storeUrl) void Linking.openURL(storeUrl).catch(() => {});
}
