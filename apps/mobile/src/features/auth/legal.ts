import * as WebBrowser from 'expo-web-browser';
import i18n from '@/features/i18n';

const WEB_URL = (process.env.EXPO_PUBLIC_WEB_URL ?? 'http://localhost:3001').replace(/\/+$/, '');

export type LegalDocument = 'terms' | 'privacy';

/** Opens the web legal page in the current language (`/terms`, `/vi/terms`); M6 moves these in-app. */
export function openLegal(document: LegalDocument) {
  const prefix = i18n.language === 'vi' ? '/vi' : '';
  return WebBrowser.openBrowserAsync(`${WEB_URL}${prefix}/${document}`);
}
