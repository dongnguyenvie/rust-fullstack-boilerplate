import { Injectable } from '@nestjs/common';
import { createGuardrails, generateSecret, generateURI, verifySync, type OTPVerifyOptions } from 'otplib';
import * as qrcode from 'qrcode';

const ISSUER = 'Heart Flint';

/** ACC-82: RFC 6238 with SHA-1, 6 digits and a 30 s step, the otplib v12 `authenticator` defaults. */
const TOTP = { algorithm: 'sha1', digits: 6, period: 30 } as const;
/** Secret bytes: the v12 `authenticator.generateSecret()` size (16 base32 characters). */
const SECRET_BYTES = 10;
/** otplib v13 refuses secrets under 16 bytes; enrolled secrets are 10, so allow that size. */
const guardrails = createGuardrails({ MIN_SECRET_BYTES: SECRET_BYTES });

@Injectable()
export class AdminTotpService {
  /** Generate a new base32 TOTP secret. */
  generateSecret(): string {
    return generateSecret({ length: SECRET_BYTES });
  }

  /** Build an otpauth:// URI for use in QR codes. */
  buildOtpauthUrl(secret: string, email: string): string {
    return generateURI({ ...TOTP, issuer: ISSUER, label: email, secret });
  }

  /** Render an otpauth URI as a base64 data URL (PNG). */
  async qrCodeDataUrl(otpauthUrl: string): Promise<string> {
    return qrcode.toDataURL(otpauthUrl);
  }

  /** Verify with a ±`window` step tolerance (admin sign-in, ACC-82: ±1 step of 30 s). */
  verifyTokenWithWindow(secret: string, token: string, window = 1): boolean {
    return this.check({ secret, token, epochTolerance: window * TOTP.period });
  }

  /** Verify a 6-digit TOTP token against a base32 secret. */
  verifyToken(secret: string, token: string): boolean {
    return this.check({ secret, token });
  }

  /** v12 returned false for a malformed token; v13 throws, so keep the boolean. */
  private check(options: Pick<OTPVerifyOptions, 'secret' | 'token' | 'epochTolerance'>): boolean {
    try {
      return verifySync({ ...TOTP, ...options, guardrails }).valid;
    } catch {
      return false;
    }
  }
}
