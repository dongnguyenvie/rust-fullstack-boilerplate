import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash } from 'crypto';
import { OAuth2Client } from 'google-auth-library';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { AuthErrorCode } from '@repo/core';
import { AuthError } from '../errors/auth-error';

const APPLE_ISSUER = 'https://appleid.apple.com';
const APPLE_JWKS_CACHE_MS = 24 * 60 * 60 * 1000;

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
}
