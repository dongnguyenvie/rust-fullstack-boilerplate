import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { importPKCS8, SignJWT } from 'jose';
import { decryptString, encryptString } from '@core/crypto/aes-gcm.util';

const APPLE_ISSUER = 'https://appleid.apple.com';
/** Apple accepts client secrets valid for up to 6 months; ours live 5 minutes. */
const CLIENT_SECRET_TTL_S = 5 * 60;

/**
 * Apple grant (ACC-17, ACC-63): exchanges the sign-in `authorizationCode` for a
 * refresh token, stored AES-GCM encrypted on the Apple identity, and revokes it
 * when the account is deleted. Needs `APPLE_TEAM_ID`, `APPLE_KEY_ID` and
 * `APPLE_PRIVATE_KEY` (base64 of the .p8); without them both calls are skipped.
 */
@Injectable()
export class AppleGrantService {
  private readonly logger = new Logger(AppleGrantService.name);

  constructor(private readonly config: ConfigService) {}

  isConfigured(): boolean {
    const apple = this.settings();
    return !!(apple.teamId && apple.keyId && apple.privateKey);
  }

  /**
   * Returns the encrypted refresh token, or null when Apple refused the code or
   * the key is not configured. Sign-in never fails because of it.
   */
  async exchangeCode(authorizationCode: string, clientId: string): Promise<string | null> {
    if (!this.isConfigured()) return null;
    try {
      const body = new URLSearchParams({
        client_id: clientId,
        client_secret: await this.clientSecret(clientId),
        code: authorizationCode,
        grant_type: 'authorization_code',
      });
      const res = await fetch(`${APPLE_ISSUER}/auth/token`, {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body,
      });
      if (!res.ok) {
        this.logger.warn(`apple_code_exchange_failed status=${res.status}`);
        return null;
      }
      const json = (await res.json()) as { refresh_token?: string };
      return json.refresh_token ? encryptString(json.refresh_token) : null;
    } catch (error) {
      this.logger.warn(`apple_code_exchange_failed ${(error as Error).message}`);
      return null;
    }
  }

  /** ACC-63. Throws on failure so the caller's queue retries. */
  async revoke(encryptedRefreshToken: string, clientId: string): Promise<void> {
    if (!this.isConfigured()) return;
    const body = new URLSearchParams({
      client_id: clientId,
      client_secret: await this.clientSecret(clientId),
      token: decryptString(encryptedRefreshToken),
      token_type_hint: 'refresh_token',
    });
    const res = await fetch(`${APPLE_ISSUER}/auth/revoke`, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body,
    });
    if (!res.ok) throw new Error(`Apple revoke failed with status ${res.status}`);
  }

  private async clientSecret(clientId: string): Promise<string> {
    const { teamId, keyId, privateKey } = this.settings();
    const key = await importPKCS8(privateKey, 'ES256');
    const now = Math.floor(Date.now() / 1000);
    return new SignJWT({})
      .setProtectedHeader({ alg: 'ES256', kid: keyId })
      .setIssuer(teamId)
      .setIssuedAt(now)
      .setExpirationTime(now + CLIENT_SECRET_TTL_S)
      .setAudience(APPLE_ISSUER)
      .setSubject(clientId)
      .sign(key);
  }

  private settings() {
    return {
      teamId: this.config.get<string>('memberAuth.apple.teamId') ?? '',
      keyId: this.config.get<string>('memberAuth.apple.keyId') ?? '',
      privateKey: this.config.get<string>('memberAuth.apple.privateKey') ?? '',
    };
  }
}
