import { createConfigFake } from '@test/index';

const importPKCS8 = jest.fn().mockResolvedValue('key');
const sign = jest.fn().mockResolvedValue('client-secret');
jest.mock('jose', () => {
  const chain: Record<string, unknown> = {};
  for (const m of [
    'setProtectedHeader',
    'setIssuer',
    'setIssuedAt',
    'setExpirationTime',
    'setAudience',
    'setSubject',
  ])
    chain[m] = jest.fn(() => chain);
  chain.sign = (...a: unknown[]) => sign(...a);
  return { importPKCS8: (...a: unknown[]) => importPKCS8(...a), SignJWT: jest.fn(() => chain) };
});
const encryptString = jest.fn((v: string) => `enc(${v})`);
const decryptString = jest.fn((v: string) => v.replace(/^enc\(|\)$/g, ''));
jest.mock('@core/crypto/aes-gcm.util', () => ({
  encryptString: (v: string) => encryptString(v),
  decryptString: (v: string) => decryptString(v),
}));

import { AppleGrantService } from './apple-grant.service';

const configured = {
  'memberAuth.apple.teamId': 'T',
  'memberAuth.apple.keyId': 'K',
  'memberAuth.apple.privateKey': 'P',
};
const make = (values: Record<string, unknown> = configured) =>
  new AppleGrantService(createConfigFake(values));

describe('AppleGrantService', () => {
  const fetchMock = jest.fn();
  beforeEach(() => {
    global.fetch = fetchMock as never;
  });

  it('ACC-17: without the key configured, both calls are skipped', async () => {
    const service = make({});
    expect(service.isConfigured()).toBe(false);
    await expect(service.exchangeCode('code', 'cid')).resolves.toBeNull();
    await expect(service.revoke('enc(rt)', 'cid')).resolves.toBeUndefined();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('ACC-17: exchanges the code and returns the encrypted refresh token', async () => {
    fetchMock.mockResolvedValue({ ok: true, json: async () => ({ refresh_token: 'rt' }) });
    await expect(make().exchangeCode('code', 'cid')).resolves.toBe('enc(rt)');
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe('https://appleid.apple.com/auth/token');
    const body = init.body as URLSearchParams;
    expect(body.get('grant_type')).toBe('authorization_code');
    expect(body.get('code')).toBe('code');
    expect(body.get('client_id')).toBe('cid');
    expect(body.get('client_secret')).toBe('client-secret');
  });

  it('ACC-17: an Apple refusal, a missing refresh token or a network error give null', async () => {
    fetchMock.mockResolvedValueOnce({ ok: false, status: 400 });
    await expect(make().exchangeCode('c', 'cid')).resolves.toBeNull();
    fetchMock.mockResolvedValueOnce({ ok: true, json: async () => ({}) });
    await expect(make().exchangeCode('c', 'cid')).resolves.toBeNull();
    fetchMock.mockRejectedValueOnce(new Error('net'));
    await expect(make().exchangeCode('c', 'cid')).resolves.toBeNull();
  });

  it('ACC-63: revoke decrypts the stored token and posts it to Apple', async () => {
    fetchMock.mockResolvedValue({ ok: true });
    await make().revoke('enc(rt)', 'cid');
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe('https://appleid.apple.com/auth/revoke');
    expect((init.body as URLSearchParams).get('token')).toBe('rt');
  });

  it('ACC-63: a failed revoke throws so the queue retries', async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 500 });
    await expect(make().revoke('enc(rt)', 'cid')).rejects.toThrow('status 500');
  });
});
