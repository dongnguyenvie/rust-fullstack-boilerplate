import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash } from 'crypto';
import { OAuth2Client } from 'google-auth-library';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { AuthErrorCode, FacebookTokenKind, DAY_MS } from '@repo/core';
import { AuthError } from '@core/auth/auth.errors';

const APPLE_ISSUER = 'https://appleid.apple.com';
const FACEBOOK_ISSUER = 'https://www.facebook.com';
const GRAPH_URL = 'https://graph.facebook.com';
const APPLE_JWKS_CACHE_MS = DAY_MS;

export interface VerifiedIdentity {
  subject: string;
  email: string | null;
  emailVerified: boolean;
  name: string | null;
  /** Apple: the `aud` the token was issued to (bundle or services id), the client id for ACC-17. */
  audience?: string;
}

/** Verifies Google / Apple id tokens against the provider keys (ACC-13). */
@Injectable()
export class IdentityTokenService {
  private readonly google = new OAuth2Client();
  private readonly facebookJwks = createRemoteJWKSet(
    new URL(`${FACEBOOK_ISSUER}/.well-known/oauth/openid/jwks/`),
    {
      cacheMaxAge: APPLE_JWKS_CACHE_MS,
    },
  );
  private readonly appleJwks = createRemoteJWKSet(new URL(`${APPLE_ISSUER}/auth/keys`), {
    cacheMaxAge: APPLE_JWKS_CACHE_MS,
  });

  constructor(private readonly config: ConfigService) {}

  async verifyGoogle(idToken: string): Promise<VerifiedIdentity> {
    const audience = this.config.get<string[]>('memberAuth.google.clientIds') ?? [];
    if (!audience.length) throw new AuthError(AuthErrorCode.INVALID_ID_TOKEN);
    try {
      const ticket = await this.google.verifyIdToken({ idToken, audience });
      const payload = ticket.getPayload();
      if (!payload?.sub) throw new Error('no sub');
      return {
        subject: payload.sub,
        email: payload.email ? payload.email.trim().toLowerCase() : null,
        emailVerified: payload.email_verified === true,
        name: payload.name ?? null,
      };
    } catch {
      throw new AuthError(AuthErrorCode.INVALID_ID_TOKEN);
    }
  }

  async verifyApple(identityToken: string, rawNonce: string): Promise<VerifiedIdentity> {
    const audience = this.config.get<string[]>('memberAuth.apple.audiences') ?? [];
    if (!audience.length) throw new AuthError(AuthErrorCode.INVALID_ID_TOKEN);
    try {
      // jwtVerify checks the signature, `iss`, `aud` and `exp`.
      const { payload } = await jwtVerify(identityToken, this.appleJwks, { issuer: APPLE_ISSUER, audience });
      const expectedNonce = createHash('sha256').update(rawNonce).digest('hex');
      if (!payload.sub || payload.nonce !== expectedNonce) throw new Error('bad nonce');
      const email = typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : null;
      return {
        subject: payload.sub,
        email,
        // Apple sends the flag as a boolean or the string "true".
        emailVerified: payload.email_verified === true || payload.email_verified === 'true',
        name: null,
        audience: typeof payload.aud === 'string' ? payload.aud : payload.aud?.[0],
      };
    } catch {
      throw new AuthError(AuthErrorCode.INVALID_ID_TOKEN);
    }
  }

  /** ACC-171 / ACC-172: a Graph access token (`debug_token` + `/me`) or a Limited Login OIDC token. */
  async verifyFacebook(token: string, kind: FacebookTokenKind, nonce?: string): Promise<VerifiedIdentity> {
    const appId = this.config.get<string>('memberAuth.facebook.appId') ?? '';
    const appSecret = this.config.get<string>('memberAuth.facebook.appSecret') ?? '';
    if (!appId) throw new AuthError(AuthErrorCode.INVALID_ID_TOKEN);
    try {
      return kind === FacebookTokenKind.LIMITED_LOGIN
        ? await this.verifyFacebookLimited(token, appId, nonce)
        : await this.verifyFacebookAccessToken(token, appId, appSecret);
    } catch {
      throw new AuthError(AuthErrorCode.INVALID_ID_TOKEN);
    }
  }

  private async verifyFacebookLimited(
    token: string,
    appId: string,
    nonce?: string,
  ): Promise<VerifiedIdentity> {
    if (!nonce) throw new Error('nonce required');
    // jwtVerify checks the signature, `iss`, `aud` and `exp`.
    const { payload } = await jwtVerify(token, this.facebookJwks, {
      issuer: FACEBOOK_ISSUER,
      audience: appId,
    });
    if (!payload.sub || payload.nonce !== nonce) throw new Error('bad nonce');
    return {
      subject: payload.sub,
      email: typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : null,
      // ACC-174: Facebook only returns a confirmed email.
      emailVerified: typeof payload.email === 'string',
      name: typeof payload.given_name === 'string' ? payload.given_name : null,
    };
  }

  private async verifyFacebookAccessToken(
    token: string,
    appId: string,
    appSecret: string,
  ): Promise<VerifiedIdentity> {
    if (!appSecret) throw new Error('no app secret');
    const debug = await this.graph('/debug_token', {
      input_token: token,
      access_token: `${appId}|${appSecret}`,
    });
    const data = debug.data as
      | { is_valid?: boolean; app_id?: string; user_id?: string; expires_at?: number }
      | undefined;
    const nowS = Math.floor(Date.now() / 1000);
    if (!data?.is_valid || data.app_id !== appId || !data.user_id) throw new Error('invalid token');
    if (data.expires_at && data.expires_at <= nowS) throw new Error('expired');
    const me = await this.graph('/me', { fields: 'id,email,first_name', access_token: token });
    if (me.id !== data.user_id) throw new Error('subject mismatch');
    const email = typeof me.email === 'string' && me.email ? me.email.trim().toLowerCase() : null;
    return {
      subject: String(me.id),
      email,
      emailVerified: email !== null,
      name: typeof me.first_name === 'string' ? me.first_name : null,
    };
  }

  private async graph(path: string, params: Record<string, string>): Promise<Record<string, any>> {
    const res = await fetch(`${GRAPH_URL}${path}?${new URLSearchParams(params)}`, {
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) throw new Error(`graph ${res.status}`);
    return (await res.json()) as Record<string, any>;
  }
}
