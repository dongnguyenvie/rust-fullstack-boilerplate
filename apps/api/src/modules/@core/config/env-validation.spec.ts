import { validate } from './env-validation';

const BASE = { DATABASE_URL: 'postgres://localhost/hf', JWT_PRIVATE_KEY: 'priv', JWT_PUBLIC_KEY: 'pub' };

const SECRETS = {
  AUTH_OTP_SECRET: 'a'.repeat(32),
  BAN_LIST_SECRET: 'b'.repeat(32),
  CONTACT_BLOCK_PEPPER: 'c'.repeat(32),
  MARKETING_UNSUBSCRIBE_SECRET: 'd'.repeat(32),
  APP_ENCRYPTION_KEY: Buffer.alloc(32, 1).toString('base64'),
};

const errorOf = (env: Record<string, unknown>): string => {
  try {
    validate(env);
  } catch (e) {
    return (e as Error).message;
  }
  return '';
};

describe('validate (env-validation)', () => {
  it('accepts the minimal dev env: secrets are optional outside production (ENG-75)', () => {
    expect(() => validate({ ...BASE, NODE_ENV: 'development' })).not.toThrow();
    expect(() => validate(BASE)).not.toThrow();
  });

  it('requires DATABASE_URL and the JWT key pair everywhere', () => {
    const message = errorOf({});
    expect(message).toContain('DATABASE_URL');
    expect(message).toContain('JWT_PRIVATE_KEY');
    expect(message).toContain('JWT_PUBLIC_KEY');
  });

  it('ENG-75: production refuses boot without each per-purpose secret and APP_ENCRYPTION_KEY', () => {
    const message = errorOf({ ...BASE, NODE_ENV: 'production' });
    for (const name of Object.keys(SECRETS)) {
      expect(message).toContain(`property ${name} has`);
    }
  });

  it('ENG-75: production boots with every secret set', () => {
    expect(() => validate({ ...BASE, ...SECRETS, NODE_ENV: 'production' })).not.toThrow();
  });

  it('ENG-75: an empty secret counts as missing in production', () => {
    expect(errorOf({ ...BASE, ...SECRETS, AUTH_OTP_SECRET: '', NODE_ENV: 'production' })).toContain(
      'AUTH_OTP_SECRET',
    );
  });

  it('ENG-77: CONTACT_BLOCK_PEPPER_V1 satisfies CONTACT_BLOCK_PEPPER for one release', () => {
    const { CONTACT_BLOCK_PEPPER: _unused, ...rest } = SECRETS;
    expect(errorOf({ ...BASE, ...rest, NODE_ENV: 'production' })).toContain('CONTACT_BLOCK_PEPPER');
    expect(() =>
      validate({ ...BASE, ...rest, CONTACT_BLOCK_PEPPER_V1: 'legacy', NODE_ENV: 'production' }),
    ).not.toThrow();
  });

  it('ENG-74: provider switches accept only their enum values; empty means unset', () => {
    expect(errorOf({ ...BASE, SMS_PROVIDER: 'sendgrid' })).toContain('SMS_PROVIDER');
    expect(errorOf({ ...BASE, PHOTO_SCREENING_PROVIDER: 'openai' })).toContain('PHOTO_SCREENING_PROVIDER');
    expect(errorOf({ ...BASE, OFFENSIVE_TEXT_PROVIDER: 'x' })).toContain('OFFENSIVE_TEXT_PROVIDER');
    expect(() =>
      validate({ ...BASE, SMS_PROVIDER: '', PHOTO_SCREENING_PROVIDER: 'rekognition' }),
    ).not.toThrow();
  });

  it('ACC-155: SMS_PROVIDER=email is accepted and SMS_EMAIL_DOMAIN must be a domain', () => {
    expect(() => validate({ ...BASE, SMS_PROVIDER: 'email', SMS_EMAIL_DOMAIN: 'phone.test' })).not.toThrow();
    expect(() => validate({ ...BASE, SMS_PROVIDER: 'email', SMS_EMAIL_DOMAIN: '' })).not.toThrow();
    expect(errorOf({ ...BASE, SMS_EMAIL_DOMAIN: 'not a domain' })).toContain('SMS_EMAIL_DOMAIN');
  });

  it('ENG-74: TWILIO_* is required only when SMS_PROVIDER=twilio', () => {
    expect(() => validate({ ...BASE, SMS_PROVIDER: 'stub' })).not.toThrow();
    const message = errorOf({ ...BASE, SMS_PROVIDER: 'twilio' });
    expect(message).toContain('property TWILIO_ACCOUNT_SID has');
    expect(message).toContain('TWILIO_AUTH_TOKEN');
    expect(() =>
      validate({ ...BASE, SMS_PROVIDER: 'twilio', TWILIO_ACCOUNT_SID: 'AC1', TWILIO_AUTH_TOKEN: 't' }),
    ).not.toThrow();
  });

  it('ENG-74: LIVEKIT_API_* is required only when LIVEKIT_URL is set', () => {
    expect(() => validate({ ...BASE, LIVEKIT_URL: '' })).not.toThrow();
    expect(errorOf({ ...BASE, LIVEKIT_URL: 'wss://lk' })).toContain('property LIVEKIT_API_KEY has');
  });

  it('ENG-74: OFFENSIVE_TEXT_URL is required when OFFENSIVE_TEXT_PROVIDER=http', () => {
    expect(errorOf({ ...BASE, OFFENSIVE_TEXT_PROVIDER: 'http' })).toContain('OFFENSIVE_TEXT_URL');
    expect(() =>
      validate({ ...BASE, OFFENSIVE_TEXT_PROVIDER: 'http', OFFENSIVE_TEXT_URL: 'http://x' }),
    ).not.toThrow();
  });

  it('ENG-74: flags are true/false and numbers match their pattern when set', () => {
    expect(errorOf({ ...BASE, SMTP_SECURE: 'yes' })).toContain('SMTP_SECURE');
    expect(errorOf({ ...BASE, AUTH_ACCESS_TTL_S: '15m' })).toContain('AUTH_ACCESS_TTL_S');
    expect(errorOf({ ...BASE, OFFENSIVE_TEXT_THRESHOLD: '0.8x' })).toContain('OFFENSIVE_TEXT_THRESHOLD');
    expect(errorOf({ ...BASE, JOBS_WORKERS: 'false' })).toContain('JOBS_WORKERS');
    expect(() =>
      validate({
        ...BASE,
        SMTP_SECURE: 'true',
        AUTH_ACCESS_TTL_S: '900',
        OFFENSIVE_TEXT_THRESHOLD: '0.8',
        SMTP_PORT: '',
        JOBS_WORKERS: 'off',
      }),
    ).not.toThrow();
  });

  it('property TRUST_PROXY_HOPS has', () => {
    expect(errorOf({ ...BASE, TRUST_PROXY_HOPS: 'true' })).toContain('property TRUST_PROXY_HOPS has');
    expect(errorOf({ ...BASE, TRUST_PROXY_HOPS: '-1' })).toContain('TRUST_PROXY_HOPS');
    expect(() => validate({ ...BASE, TRUST_PROXY_HOPS: '2' })).not.toThrow();
  });
});
