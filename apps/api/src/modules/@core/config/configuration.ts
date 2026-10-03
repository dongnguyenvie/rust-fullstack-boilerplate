import { normalizeKeyPrefix } from '../s3/storage-keys';
import { publicWebOrigin } from './public-web-url';

// Typed configuration factory — all env vars in one place
// APP_ENV controls app-level behavior (local/development/staging/production)
// NODE_ENV controls Node.js runtime behavior (development/production/test)
// Use APP_ENV when you want to run with prod Node.js optimizations but dev/staging services
const appEnv = process.env.APP_ENV || process.env.NODE_ENV || 'development';

/**
 * Integer env var → its value, or `fallback` when unset or unparseable.
 * Unlike `parseInt(...) || fallback`, a parsed `0` is kept.
 */
function intFromEnv(name: string, fallback: number): number {
  const parsed = Number.parseInt(process.env[name] ?? '', 10);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export const configuration = () => {
  return {
    port: parseInt(process.env.PORT || '7001', 10) || 7001,
    nodeEnv: process.env.NODE_ENV || 'development',
    appEnv,
    publicWebUrl: publicWebOrigin(process.env.PUBLIC_WEB_URL),
    corsAllowedOrigins: process.env.CORS_ALLOWED_ORIGINS || 'http://localhost:3000',
    // Express `trust proxy` hop count: `req.ip` is the address this many hops
    // from the right of `x-forwarded-for`, so a client-written left-most entry
    // never becomes the rate-limit key.
    trustProxyHops: intFromEnv('TRUST_PROXY_HOPS', 1),
    database: {
      url: process.env.DATABASE_URL,
      // Strictly `=== 'development'`, unlike `env.isDevelopment` below: query
      // logging is too noisy for every non-production environment.
      queryLoggingEnabled: appEnv === 'development',
    },
    redis: {
      host: process.env.REDIS_HOST || 'localhost',
      port: parseInt(process.env.REDIS_PORT || '6379', 10) || 6379,
      password: process.env.REDIS_PASSWORD || undefined,
      db: parseInt(process.env.REDIS_DB || '0', 10) || 0,
      queueDb: parseInt(process.env.REDIS_QUEUE_DB || '2', 10) || 2,
    },
    jwt: {
      // RS256: private key for signing, public key for verification (base64-encoded PEM)
      privateKey: Buffer.from(process.env.JWT_PRIVATE_KEY || '', 'base64').toString('utf8'),
      publicKey: Buffer.from(process.env.JWT_PUBLIC_KEY || '', 'base64').toString('utf8'),
      expiresIn: parseInt(process.env.JWT_EXPIRES_IN || '86400', 10) || 86400,
    },
    auth: {
      // Makes every guard admit every caller. Local-only debugging aid.
      // Compared strictly against `'true'` so a stray spelling never disables auth.
      bypass: process.env.BYPASS_AUTH === 'true',
    },
    // SMS for phone sign-in (ACC-150..155). `stub` logs the code and is refused in production.
    sms: {
      provider: process.env.SMS_PROVIDER || (process.env.NODE_ENV === 'production' ? 'twilio' : 'stub'),
      allowedCountries: (process.env.SMS_ALLOWED_COUNTRIES || 'VN')
        .split(',')
        .map((c) => c.trim().toUpperCase())
        .filter(Boolean),
      twilio: {
        accountSid: process.env.TWILIO_ACCOUNT_SID || '',
        authToken: process.env.TWILIO_AUTH_TOKEN || '',
        messagingServiceSid: process.env.TWILIO_MESSAGING_SERVICE_SID || '',
        from: process.env.TWILIO_FROM || '',
      },
    },
    // Member sign-in (email OTP, phone OTP, Google, Apple, Facebook) and device sessions.
    memberAuth: {
      accessTtlS: intFromEnv('AUTH_ACCESS_TTL_S', 15 * 60),
      refreshTtlDays: intFromEnv('AUTH_REFRESH_TTL_DAYS', 30),
      maxSessions: intFromEnv('AUTH_MAX_SESSIONS', 10),
      // HMAC key for OTP hashes. Falls back to a digest of the JWT private key so dev boots without it.
      otpSecret: process.env.AUTH_OTP_SECRET || '',
      google: {
        clientIds: [
          process.env.GOOGLE_CLIENT_ID_IOS,
          process.env.GOOGLE_CLIENT_ID_ANDROID,
          process.env.GOOGLE_CLIENT_ID_WEB,
        ].filter((id): id is string => !!id),
      },
      facebook: {
        appId: process.env.FACEBOOK_APP_ID || '',
        appSecret: process.env.FACEBOOK_APP_SECRET || '',
      },
      apple: {
        // Bundle id (native) and services id (web).
        audiences: [process.env.APPLE_BUNDLE_ID, process.env.APPLE_SERVICES_ID].filter(
          (id): id is string => !!id,
        ),
        // Sign in with Apple key, for the code exchange and grant revoke (ACC-17, ACC-63).
        teamId: process.env.APPLE_TEAM_ID || '',
        keyId: process.env.APPLE_KEY_ID || '',
        privateKey: Buffer.from(process.env.APPLE_PRIVATE_KEY || '', 'base64').toString('utf8'),
      },
    },
    // App Store in-app purchase verification and Server Notifications v2 (subscriptions.md SUB-7, SUB-12).
    appStore: {
      bundleId: process.env.APP_STORE_BUNDLE_ID || process.env.APPLE_BUNDLE_ID || '',
      // In-App Purchase key from App Store Connect (Users and Access > Integrations), base64 of the .p8.
      issuerId: process.env.APP_STORE_ISSUER_ID || '',
      keyId: process.env.APP_STORE_KEY_ID || '',
      privateKey: Buffer.from(process.env.APP_STORE_PRIVATE_KEY || '', 'base64').toString('utf8'),
      // 'Production' | 'Sandbox'. Production also accepts Sandbox transactions (App Review, TestFlight).
      environment: process.env.APP_STORE_ENVIRONMENT === 'Production' ? 'Production' : 'Sandbox',
      // Required to verify Production signed data.
      appAppleId: intFromEnv('APP_STORE_APP_APPLE_ID', 0) || undefined,
      // Apple root certificates (DER, base64), comma separated: https://www.apple.com/certificateauthority/
      rootCertificates: (process.env.APP_STORE_ROOT_CERTS || '')
        .split(',')
        .map((c) => c.trim())
        .filter(Boolean),
    },
    // Google Play purchase verification and Real-time Developer Notifications (subscriptions.md SUB-7, SUB-12).
    googlePlay: {
      packageName: process.env.GOOGLE_PLAY_PACKAGE_NAME || '',
      // Service account JSON with Play Console API access, base64.
      serviceAccount: Buffer.from(process.env.GOOGLE_PLAY_SERVICE_ACCOUNT || '', 'base64').toString('utf8'),
      // Pub/Sub push subscription: the endpoint URL set as the OIDC audience, and the account it signs as.
      pubsubAudience: process.env.GOOGLE_PLAY_PUBSUB_AUDIENCE || '',
      pubsubServiceAccountEmail: process.env.GOOGLE_PLAY_PUBSUB_SERVICE_ACCOUNT_EMAIL || '',
    },
    graphql: {
      playground: appEnv !== 'production',
      introspection: appEnv !== 'production',
      debug: appEnv === 'development' || appEnv === 'local',
    },
    seed: {
      // Seeds the demo staff accounts at API startup. Their passwords are in
      // source control, so this must never be true outside local dev.
      onStart: process.env.SEED_ON_START === 'true',
    },
    encryption: {
      // AES-256-GCM key: base64-encoded 32 bytes. Generate: openssl rand -base64 32
      // Load-bearing for 2FA secrets.
      key: process.env.APP_ENCRYPTION_KEY || '',
    },
    storage: {
      publicUrl: process.env.S3_PUBLIC_URL || process.env.S3_ENDPOINT || undefined,
      // S3-compatible object storage. Endpoint only for non-AWS providers
      // (MinIO, R2…); path-style is forced when an endpoint is set.
      endpoint: process.env.S3_ENDPOINT || undefined,
      region: process.env.S3_REGION || 'us-east-1',
      bucket: process.env.S3_BUCKET || '',
      accessKeyId: process.env.S3_ACCESS_KEY_ID || '',
      secretAccessKey: process.env.S3_SECRET_ACCESS_KEY || '',
      forcePathStyle: process.env.S3_FORCE_PATH_STYLE === 'true' || undefined,
      presignTtlS: parseInt(process.env.S3_PRESIGN_TTL_S || '900', 10),
      // Prepended to every object key so dev machines can share one bucket
      // (`dev/<name>/`). Normalised to end with a single `/`; empty = no prefix.
      keyPrefix: normalizeKeyPrefix(process.env.S3_KEY_PREFIX),
    },
    env: {
      isProduction: appEnv === 'production',
      isDevelopment: appEnv !== 'production',
      isTest: process.env.NODE_ENV === 'test',
    },
  };
};

export type IAppConfig = ReturnType<typeof configuration>;
