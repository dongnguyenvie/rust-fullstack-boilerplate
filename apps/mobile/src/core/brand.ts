/**
 * The app's identity (ENG-497): every Heart Flint value that infrastructure needs comes from here,
 * so `src/core` holds no product name, scheme or key prefix of its own. Keep it in step with
 * `app.json` (`scheme`, `ios.bundleIdentifier`, `android.package`). The palette is `colors.ts`.
 */

/** Deep-link scheme (`app.json` `scheme`): `heartflint://chats/<id>`. */
export const LINK_SCHEME = 'heartflint';

/** Bundle id, for the release name where the runtime reports none (Expo Go). */
/** WebSocket subprotocol of the realtime endpoint (`GET /v1/realtime`). */
export const REALTIME_PROTOCOL = `${LINK_SCHEME}.realtime.v1`;

export const APP_ID = 'app.heartflint.mobile';

const STORAGE_PREFIX = 'hf.';

/** A device-storage key (AsyncStorage, SecureStore) under the app's prefix: `storageKey('deviceId')` is `hf.deviceId`. */
export function storageKey(name: string) {
  return `${STORAGE_PREFIX}${name}`;
}
