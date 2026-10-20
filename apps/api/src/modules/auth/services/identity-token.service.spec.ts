import { createHash } from 'crypto';
import { AuthErrorCode, FacebookTokenKind } from '@repo/core';
import { createConfigFake } from '@test/index';

const verifyIdToken = jest.fn();
const jwtVerify = jest.fn();
jest.mock('google-auth-library', () => ({
  OAuth2Client: jest.fn().mockImplementation(() => ({ verifyIdToken })),
}));
jest.mock('jose', () => ({
  createRemoteJWKSet: jest.fn(() => 'jwks'),
  jwtVerify: (...a: unknown[]) => jwtVerify(...a),
}));

import { IdentityTokenService } from './identity-token.service';

const cfg = {
  'memberAuth.google.clientIds': ['g-client'],
  'memberAuth.apple.audiences': ['com.hf.app'],
  'memberAuth.facebook.appId': 'fb-app',
  'memberAuth.facebook.appSecret': 'fb-secret',
};
const make = (values: Record<string, unknown> = cfg) => new IdentityTokenService(createConfigFake(values));
const code = async (p: Promise<unknown>) => ((await p.catch((e) => e)) as { code: string }).code;

describe('IdentityTokenService', () => {
  const fetchMock = jest.fn();
  beforeEach(() => {
    global.fetch = fetchMock as never;
  });
  const graph = (...bodies: unknown[]) =>
    bodies.forEach((b) => fetchMock.mockResolvedValueOnce({ ok: true, json: async () => b }));

  describe('verifyGoogle (ACC-13)', () => {
    it('maps the payload, lower-casing the email', async () => {
      verifyIdToken.mockResolvedValue({
        getPayload: () => ({ sub: 'g1', email: ' A@B.Co ', email_verified: true, name: 'Ann' }),
      });
      await expect(make().verifyGoogle('t')).resolves.toEqual({
        subject: 'g1',
        email: 'a@b.co',
        emailVerified: true,
        name: 'Ann',
      });
      expect(verifyIdToken).toHaveBeenCalledWith({ idToken: 't', audience: ['g-client'] });
    });

    it('treats a missing verified flag as unverified', async () => {
      verifyIdToken.mockResolvedValue({ getPayload: () => ({ sub: 'g1', email: 'a@b.co' }) });
      expect((await make().verifyGoogle('t')).emailVerified).toBe(false);
    });

    it('INVALID_ID_TOKEN when the library rejects, there is no sub, or no client id is configured', async () => {
      verifyIdToken.mockRejectedValue(new Error('bad'));
      expect(await code(make().verifyGoogle('t'))).toBe(AuthErrorCode.INVALID_ID_TOKEN);
      verifyIdToken.mockResolvedValue({ getPayload: () => ({}) });
      expect(await code(make().verifyGoogle('t'))).toBe(AuthErrorCode.INVALID_ID_TOKEN);
      expect(await code(make({}).verifyGoogle('t'))).toBe(AuthErrorCode.INVALID_ID_TOKEN);
    });
  });

  describe('verifyApple (ACC-13)', () => {
    const nonce = 'raw-nonce';
    const hashed = createHash('sha256').update(nonce).digest('hex');

    it('accepts a token whose nonce is the SHA-256 of the raw nonce', async () => {
      jwtVerify.mockResolvedValue({
        payload: { sub: 'a1', email: 'X@Y.co', email_verified: 'true', nonce: hashed, aud: 'com.hf.app' },
      });
      await expect(make().verifyApple('t', nonce)).resolves.toEqual({
        subject: 'a1',
        email: 'x@y.co',
        emailVerified: true,
        name: null,
        audience: 'com.hf.app',
      });
      expect(jwtVerify).toHaveBeenCalledWith('t', 'jwks', {
        issuer: 'https://appleid.apple.com',
        audience: ['com.hf.app'],
      });
    });

    it('INVALID_ID_TOKEN on a nonce mismatch, a missing sub, a verify failure or no audience configured', async () => {
      jwtVerify.mockResolvedValue({ payload: { sub: 'a1', nonce: 'other' } });
      expect(await code(make().verifyApple('t', nonce))).toBe(AuthErrorCode.INVALID_ID_TOKEN);
      jwtVerify.mockResolvedValue({ payload: { nonce: hashed } });
      expect(await code(make().verifyApple('t', nonce))).toBe(AuthErrorCode.INVALID_ID_TOKEN);
      jwtVerify.mockRejectedValue(new Error('exp'));
      expect(await code(make().verifyApple('t', nonce))).toBe(AuthErrorCode.INVALID_ID_TOKEN);
      expect(await code(make({}).verifyApple('t', nonce))).toBe(AuthErrorCode.INVALID_ID_TOKEN);
    });
  });

  describe('verifyFacebook (ACC-171..174)', () => {
    const access = FacebookTokenKind.ACCESS_TOKEN;

    it('ACC-171: validates a Graph access token with debug_token and /me', async () => {
      graph(
        { data: { is_valid: true, app_id: 'fb-app', user_id: '9' } },
        { id: '9', email: 'F@B.co', first_name: 'Fay' },
      );
      await expect(make().verifyFacebook('tok', access)).resolves.toEqual({
        subject: '9',
        email: 'f@b.co',
        emailVerified: true,
        name: 'Fay',
      });
    });

    it('ACC-174: no email from Facebook means unverified, no email', async () => {
      graph({ data: { is_valid: true, app_id: 'fb-app', user_id: '9' } }, { id: '9' });
      await expect(make().verifyFacebook('tok', access)).resolves.toMatchObject({
        email: null,
        emailVerified: false,
      });
    });

    it.each([
      ['invalid token', { data: { is_valid: false } }],
      ['another app', { data: { is_valid: true, app_id: 'other', user_id: '9' } }],
      ['expired token', { data: { is_valid: true, app_id: 'fb-app', user_id: '9', expires_at: 1 } }],
    ])('ACC-171: %s is INVALID_ID_TOKEN', async (_n, body) => {
      graph(body);
      expect(await code(make().verifyFacebook('tok', access))).toBe(AuthErrorCode.INVALID_ID_TOKEN);
    });

    it('ACC-171: a /me id different from the debugged user is refused', async () => {
      graph({ data: { is_valid: true, app_id: 'fb-app', user_id: '9' } }, { id: '10' });
      expect(await code(make().verifyFacebook('tok', access))).toBe(AuthErrorCode.INVALID_ID_TOKEN);
    });

    it('a Graph HTTP error, a missing app id or a missing secret is INVALID_ID_TOKEN', async () => {
      fetchMock.mockResolvedValueOnce({ ok: false, status: 500 });
      expect(await code(make().verifyFacebook('tok', access))).toBe(AuthErrorCode.INVALID_ID_TOKEN);
      expect(await code(make({}).verifyFacebook('tok', access))).toBe(AuthErrorCode.INVALID_ID_TOKEN);
      expect(await code(make({ 'memberAuth.facebook.appId': 'x' }).verifyFacebook('tok', access))).toBe(
        AuthErrorCode.INVALID_ID_TOKEN,
      );
    });

    it('ACC-172: Limited Login needs the nonce to match', async () => {
      jwtVerify.mockResolvedValue({
        payload: { sub: 'f1', nonce: 'n1', email: 'L@B.co', given_name: 'Lee' },
      });
      await expect(make().verifyFacebook('t', FacebookTokenKind.LIMITED_LOGIN, 'n1')).resolves.toEqual({
        subject: 'f1',
        email: 'l@b.co',
        emailVerified: true,
        name: 'Lee',
      });
      expect(await code(make().verifyFacebook('t', FacebookTokenKind.LIMITED_LOGIN, 'bad'))).toBe(
        AuthErrorCode.INVALID_ID_TOKEN,
      );
      expect(await code(make().verifyFacebook('t', FacebookTokenKind.LIMITED_LOGIN))).toBe(
        AuthErrorCode.INVALID_ID_TOKEN,
      );
    });
  });
});
