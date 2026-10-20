import type { IAppConfig } from './configuration';

/** `configuration.ts` reads `NODE_ENV` / `APP_ENV` at import, so each case loads it fresh over its own env. */
function load(env: Record<string, string | undefined>): IAppConfig {
  const saved = process.env;
  process.env = { ...env } as NodeJS.ProcessEnv;
  try {
    let result: IAppConfig | undefined;
    jest.isolateModules(() => {
      const { configuration } = jest.requireActual<typeof import('./configuration')>('./configuration');
      result = configuration();
    });
    return result!;
  } finally {
    process.env = saved;
  }
}

describe('configuration', () => {
  it('ENG-75: outside production an unset secret gets the public heart-flint-dev-<purpose> value', () => {
    const config = load({ NODE_ENV: 'development' });
    expect(config.secrets).toEqual({
      otp: 'heart-flint-dev-otp',
      banList: 'heart-flint-dev-ban-list',
      contactBlockPepper: 'heart-flint-dev-contact-pepper',
      marketingUnsubscribe: 'heart-flint-dev-marketing-unsubscribe',
    });
  });

  it('ENG-75: in production an unset secret stays empty (env-validation then refuses boot)', () => {
    const config = load({ NODE_ENV: 'production' });
    expect(config.secrets).toEqual({
      otp: '',
      banList: '',
      contactBlockPepper: '',
      marketingUnsubscribe: '',
    });
  });

  it('ENG-75: each secret is read from its own var, trimmed, never chained through another', () => {
    const config = load({ NODE_ENV: 'production', AUTH_OTP_SECRET: ' otp ', JWT_PRIVATE_KEY: 'jwt' });
    expect(config.secrets.otp).toBe('otp');
    expect(config.secrets.banList).toBe('');
  });

  it('ENG-77: renamed vars read the new name first, then the old one', () => {
    const legacy = load({
      CONTACT_BLOCK_PEPPER_V1: 'v1',
      SMTP_PASS: 'old',
      JWT_EXPIRES_IN: '60',
      VERIFICATION_MODE: 'auto',
    });
    expect(legacy.secrets.contactBlockPepper).toBe('v1');
    expect(legacy.mail.smtp.password).toBe('old');
    expect(legacy.jwt.expiresIn).toBe(60);
    expect(legacy.moderation.faceVerification.autoApprove).toBe(true);

    const both = load({
      CONTACT_BLOCK_PEPPER: 'new',
      CONTACT_BLOCK_PEPPER_V1: 'v1',
      SMTP_PASSWORD: 'p',
      SMTP_PASS: 'old',
      JWT_EXPIRES_IN_S: '120',
      JWT_EXPIRES_IN: '60',
    });
    expect(both.secrets.contactBlockPepper).toBe('new');
    expect(both.mail.smtp.password).toBe('p');
    expect(both.jwt.expiresIn).toBe(120);
  });

  it('ENG-78: publicWebUrl defaults to the Nuxt dev port and publicApiUrl to the API port', () => {
    const config = load({ PORT: '7100' });
    expect(config.publicWebUrl).toBe('http://localhost:3001');
    expect(config.publicApiUrl).toBe('http://localhost:7100');
    expect(load({ PUBLIC_API_URL: 'https://api.heartflint.app//' }).publicApiUrl).toBe(
      'https://api.heartflint.app',
    );
  });

  it('keeps a parsed 0 for integer vars instead of falling back', () => {
    const config = load({ TRUST_PROXY_HOPS: '0', SHUTDOWN_TIMEOUT_MS: 'abc' });
    expect(config.trustProxyHops).toBe(0);
    expect(config.shutdownTimeoutMs).toBe(15_000);
  });

  it('ENG-73: a rule-constant key maps to undefined when unset or not positive', () => {
    const config = load({ PHOTO_SCREENING_REJECT_AT: '0', OFFENSIVE_TEXT_THRESHOLD: '' });
    expect(config.moderation.photoScreening.rejectAt).toBeUndefined();
    expect(config.chats.offensiveText.threshold).toBe(0.8);
    expect(config.users.locationMinIntervalS).toBeUndefined();
    expect(load({ USERS_LOCATION_MIN_INTERVAL_S: '0' }).users.locationMinIntervalS).toBe(0);
  });

  it('providers are stub outside production and real ones in production', () => {
    const dev = load({ NODE_ENV: 'development' });
    expect(dev.sms.provider).toBe('stub');
    expect(dev.moderation.photoScreening.provider).toBe('stub');
    expect(dev.env).toEqual({ isProduction: false, isDevelopment: true, isTest: false });

    const prod = load({ NODE_ENV: 'production' });
    expect(prod.sms.provider).toBe('twilio');
    expect(prod.moderation.photoScreening.provider).toBe('rekognition');
    expect(prod.graphql.introspection).toBe(false);
    expect(prod.env.isProduction).toBe(true);
  });

  it('APP_ENV overrides NODE_ENV for app behaviour but not for secret fallbacks', () => {
    const config = load({ NODE_ENV: 'production', APP_ENV: 'staging' });
    expect(config.env.isProduction).toBe(false);
    expect(config.graphql.introspection).toBe(true);
    expect(config.secrets.otp).toBe('');
  });

  it('splits list vars and drops blanks', () => {
    const config = load({ SMS_ALLOWED_COUNTRIES: 'vn, us ,', SES_SNS_TOPIC_ARNS: 'a, ,b' });
    expect(config.sms.allowedCountries).toEqual(['VN', 'US']);
    expect(config.mail.sesSnsTopicArns).toEqual(['a', 'b']);
  });
});
