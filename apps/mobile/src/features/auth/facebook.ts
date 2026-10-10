import { randomUUID } from 'expo-crypto';
import { Platform } from 'react-native';
import { FacebookTokenKind } from '@repo/core';
import { FACEBOOK_APP_ID } from '@/lib/config';
import { AccessToken, AuthenticationToken, LoginManager } from 'react-native-fbsdk-next';

export type FacebookCredential = {
  token: string;
  kind: FacebookTokenKind;
  /** Limited Login only: the raw nonce the token carries (ACC-172). */
  nonce: string | null;
};

const PERMISSIONS = ['public_profile', 'email'];

/** ACC-178: without a Facebook app id the button is hidden. */
export function isFacebookAvailable(): boolean {
  return !!FACEBOOK_APP_ID;
}

/**
 * Native Facebook login (ACC-177): iOS uses Limited Login and sends the OIDC token with its nonce,
 * Android sends the access token. Null when the member cancels. Needs a dev build.
 */
export async function getFacebookCredential(): Promise<FacebookCredential | null> {
  if (Platform.OS === 'ios') {
    const nonce = randomUUID();
    const result = await LoginManager.logInWithPermissions(PERMISSIONS, 'limited', nonce);
    if (result.isCancelled) return null;
    const auth = await AuthenticationToken.getAuthenticationTokenIOS();
    if (!auth?.authenticationToken) throw new Error('Facebook returned no authentication token');
    // Drop the local Facebook session so the next attempt asks again.
    LoginManager.logOut();
    return { token: auth.authenticationToken, kind: FacebookTokenKind.LIMITED_LOGIN, nonce };
  }
  const result = await LoginManager.logInWithPermissions(PERMISSIONS);
  if (result.isCancelled) return null;
  const access = await AccessToken.getCurrentAccessToken();
  if (!access?.accessToken) throw new Error('Facebook returned no access token');
  LoginManager.logOut();
  return { token: access.accessToken, kind: FacebookTokenKind.ACCESS_TOKEN, nonce: null };
}
