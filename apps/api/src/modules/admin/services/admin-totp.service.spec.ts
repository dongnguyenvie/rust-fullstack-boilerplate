import { createGuardrails, generateSync } from 'otplib';
import { AdminTotpService } from './admin-totp.service';

describe('AdminTotpService', () => {
  const service = new AdminTotpService();
  // The service's secrets are 10 bytes, under otplib's default 16-byte minimum.
  const totpCode = (secret: string) =>
    generateSync({ secret, guardrails: createGuardrails({ MIN_SECRET_BYTES: 10 }) });

  it('ACC-82: generates a base32 secret and an otpauth URI for Heart Flint', () => {
    const secret = service.generateSecret();
    expect(secret).toMatch(/^[A-Z2-7]+$/);
    const uri = service.buildOtpauthUrl(secret, 'a@b.co');
    expect(uri).toMatch(/^otpauth:\/\/totp\//);
    expect(uri).toContain('issuer=Heart%20Flint');
    expect(uri).toContain(`secret=${secret}`);
  });

  it('renders the URI as a PNG data URL', async () => {
    await expect(service.qrCodeDataUrl('otpauth://totp/x?secret=ABC')).resolves.toMatch(
      /^data:image\/png;base64,/,
    );
  });

  it('ACC-82: accepts the current code and rejects a wrong one', () => {
    const secret = service.generateSecret();
    const code = totpCode(secret);
    expect(service.verifyToken(secret, code)).toBe(true);
    expect(service.verifyTokenWithWindow(secret, code)).toBe(true);
    const wrong = code === '000000' ? '000001' : '000000';
    expect(service.verifyTokenWithWindow(secret, wrong)).toBe(false);
  });

  it('ACC-82: tolerates ±1 step of 30 s but not 2', () => {
    const secret = service.generateSecret();
    const now = Date.now();
    jest.spyOn(Date, 'now').mockReturnValue(now);
    const previous = totpCode(secret);
    const spy = jest.spyOn(Date, 'now');
    spy.mockReturnValue(now + 30_000);
    expect(service.verifyTokenWithWindow(secret, previous)).toBe(true);
    spy.mockReturnValue(now + 90_000);
    expect(service.verifyTokenWithWindow(secret, previous)).toBe(false);
    spy.mockRestore();
  });
});
