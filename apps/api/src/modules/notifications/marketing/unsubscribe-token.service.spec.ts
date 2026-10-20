import { createHmac } from 'node:crypto';
import { createConfigFake, createTestingModule } from '@test/index';
import { ConfigService } from '@nestjs/config';
import { UnsubscribeTokenService, emailHash } from './unsubscribe-token.service';

const SECRET = 'unsubscribe-secret';
const USER_ID = '0192f6a0-0000-7000-8000-000000000001';

async function serviceWith(values: Record<string, unknown>) {
  const module = await createTestingModule(
    [UnsubscribeTokenService],
    [{ token: ConfigService, useValue: createConfigFake(values) }],
  );
  return module.get(UnsubscribeTokenService);
}

describe('UnsubscribeTokenService (MKT-16)', () => {
  let service: UnsubscribeTokenService;

  beforeEach(async () => {
    service = await serviceWith({ 'secrets.marketingUnsubscribe': SECRET });
  });

  it('MKT-16: refuses to start without the signing secret', async () => {
    await expect(serviceWith({})).rejects.toThrow('Config key secrets.marketingUnsubscribe is not set');
  });

  it('MKT-16: signs as base64url(userId).base64url(HMAC-SHA256(userId))', () => {
    const mac = createHmac('sha256', SECRET).update(USER_ID).digest('base64url');
    expect(service.sign(USER_ID)).toBe(`${Buffer.from(USER_ID).toString('base64url')}.${mac}`);
  });

  it('MKT-16: verifies its own token back to the member id, with no expiry', () => {
    expect(service.verify(service.sign(USER_ID))).toBe(USER_ID);
  });

  it('MKT-16: rejects a token signed with another secret', async () => {
    const other = await serviceWith({ 'secrets.marketingUnsubscribe': 'other-secret' });
    expect(service.verify(other.sign(USER_ID))).toBeNull();
  });

  it('MKT-16: rejects a token whose id was swapped', () => {
    const [, mac] = service.sign(USER_ID).split('.');
    const forged = `${Buffer.from('0192f6a0-0000-7000-8000-000000000002').toString('base64url')}.${mac}`;
    expect(service.verify(forged)).toBeNull();
  });

  it.each([
    ['null', null],
    ['undefined', undefined],
    ['empty', ''],
    ['no dot', 'abc'],
    ['empty mac', 'abc.'],
    ['empty id', '.abc'],
    ['wrong mac length', `${Buffer.from(USER_ID).toString('base64url')}.short`],
    ['over 200 chars', `${'a'.repeat(150)}.${'b'.repeat(51)}`],
  ])('MKT-16: rejects a malformed token (%s)', (_label, token) => {
    expect(service.verify(token)).toBeNull();
  });
});

describe('emailHash (MKT-18)', () => {
  it('MKT-18: hashes the trimmed, lower-cased address with SHA-256 hex', () => {
    expect(emailHash('  Ana@Example.COM ')).toBe(emailHash('ana@example.com'));
    expect(emailHash('ana@example.com')).toMatch(/^[0-9a-f]{64}$/);
    expect(emailHash('ana@example.com')).not.toBe(emailHash('bo@example.com'));
  });
});
