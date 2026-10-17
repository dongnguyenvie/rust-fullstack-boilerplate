// Jest `setupFiles`: the environment the API boots with in e2e (ENG-451).
// Plain assignments come first so the app's own `dotenv` never wins over them.
import { generateKeyPairSync } from 'node:crypto';

export const E2E_PG_PORT = Number(process.env.E2E_PG_PORT ?? 55432);
export const E2E_REDIS_PORT = Number(process.env.E2E_REDIS_PORT ?? 56379);
export const E2E_ADMIN_EMAIL = 'admin@e2e.heartflint.test';
export const E2E_ADMIN_PASSWORD = 'e2e-admin-password-1';

export function e2eEnv(): Record<string, string> {
  const { privateKey, publicKey } = generateKeyPairSync('rsa', {
    modulusLength: 2048,
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
    publicKeyEncoding: { type: 'spki', format: 'pem' },
  });
  const b64 = (pem: string) => Buffer.from(pem).toString('base64');
  return {
    NODE_ENV: 'test',
    APP_ENV: 'local',
    DATABASE_URL: `postgresql://e2e:e2e@localhost:${E2E_PG_PORT}/heart_flint_e2e?schema=public`,
    REDIS_HOST: 'localhost',
    REDIS_PORT: String(E2E_REDIS_PORT),
    REDIS_PASSWORD: '',
    REDIS_DB: '0',
    REDIS_QUEUE_DB: '2',
    JWT_PRIVATE_KEY: b64(privateKey),
    JWT_PUBLIC_KEY: b64(publicKey),
    SMS_PROVIDER: 'stub',
    PHOTO_SCREENING_PROVIDER: 'stub',
    VIDEO_SCREENING_PROVIDER: 'stub',
    FACE_VERIFICATION_PROVIDER: 'stub',
    S3_BUCKET: 'e2e-bucket',
    S3_ENDPOINT: '',
    S3_PUBLIC_URL: '',
    S3_KEY_PREFIX: '',
    SENTRY_DSN: '',
    POSTHOG_KEY: '',
    ADMIN_EMAIL: E2E_ADMIN_EMAIL,
    ADMIN_PASSWORD: E2E_ADMIN_PASSWORD,
    SEED_DEMO: 'false',
    TRUST_PROXY_HOPS: '1',
    APP_ENCRYPTION_KEY: Buffer.alloc(32, 7).toString('base64'),
  };
}

// Always assigned: a DATABASE_URL or REDIS_HOST exported in the developer's shell must never reach e2e.
Object.assign(process.env, e2eEnv());

// eventemitter2 warns when an event has more than 10 listeners (the full app does) by handing an Error
// made inside jest's vm context to `process.emitWarning`, which Node rejects as foreign. Pass its text instead.
const emitWarning = process.emitWarning.bind(process);
process.emitWarning = ((warning: string | Error, ...rest: unknown[]) =>
  (emitWarning as (...args: unknown[]) => void)(typeof warning === 'string' ? warning : `${warning.name}: ${warning.message}`, ...rest)) as typeof process.emitWarning;
