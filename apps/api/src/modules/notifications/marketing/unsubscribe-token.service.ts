import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

/**
 * MKT-16: `base64url(userId).base64url(HMAC-SHA256(userId))`. No expiry, so a link in an old email
 * keeps working. The key is `MARKETING_UNSUBSCRIBE_SECRET`, else the OTP secret, so dev works out of the box.
 */
@Injectable()
export class UnsubscribeTokenService {
  private readonly key: string;

  constructor(config: ConfigService) {
    this.key =
      config.get<string>('MARKETING_UNSUBSCRIBE_SECRET')?.trim() ||
      config.get<string>('AUTH_OTP_SECRET')?.trim() ||
      'dev-marketing-unsubscribe';
  }

  sign(userId: string): string {
    return `${Buffer.from(userId).toString('base64url')}.${this.mac(userId)}`;
  }

  /** The member id, or null for anything not signed by us. */
  verify(token: string | null | undefined): string | null {
    if (!token || token.length > 200) return null;
    const [idPart, macPart] = token.split('.');
    if (!idPart || !macPart) return null;
    const userId = Buffer.from(idPart, 'base64url').toString('utf8');
    const expected = Buffer.from(this.mac(userId));
    const given = Buffer.from(macPart);
    if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
    return userId;
  }

  private mac(userId: string): string {
    return createHmac('sha256', this.key).update(userId).digest('base64url');
  }
}

/** MKT-18: suppression rows key on this, never on the address itself. */
export function emailHash(email: string): string {
  return createHash('sha256').update(email.trim().toLowerCase()).digest('hex');
}
