import { normalizeKeyPrefix } from '../s3/storage-keys';
import { publicWebOrigin } from './public-web-url';

// Typed configuration factory — all env vars in one place
// APP_ENV controls app-level behavior (local/development/staging/production)
// NODE_ENV controls Node.js runtime behavior (development/production/test)
// Use APP_ENV when you want to run with prod Node.js optimizations but dev/staging services
const appEnv = process.env.APP_ENV || process.env.NODE_ENV || 'development';
const nodeProduction = process.env.NODE_ENV === 'production';

/** Trimmed value of the first set env var in `names` (new name first, then legacy names kept for one release). */
function strFromEnv(names: string | readonly string[], fallback = ''): string {
  for (const name of typeof names === 'string' ? [names] : names) {
    const value = process.env[name]?.trim();
    if (value) return value;
  }
  return fallback;
}

/** Comma-separated env var → trimmed, non-empty items. */
function listFromEnv(name: string): string[] {
  return strFromEnv(name)
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

/** Positive number env var → its value, or `undefined` so the owning module's rule constant applies. */
function positiveFromEnv(name: string): number | undefined {
  const parsed = Number(strFromEnv(name));
  return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
}

/**
 * HMAC / pepper secret for one purpose. Never chained through another secret or the JWT key.
 * Outside `NODE_ENV=production` an unset secret gets a public dev literal so a fresh clone boots;
 * in production it stays empty and `env-validation.ts` refuses boot.
 */
function secretFromEnv(names: string | readonly string[], purpose: string): string {
  return strFromEnv(names) || (nodeProduction ? '' : `heart-flint-dev-${purpose}`);
}

/**
 * Integer env var → its value, or `fallback` when unset or unparseable.
 * Unlike `parseInt(...) || fallback`, a parsed `0` is kept.
 */
function intFromEnv(names: string | readonly string[], fallback: number): number {
  const parsed = Number.parseInt(strFromEnv(names), 10);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export const configuration = () => {
  const port = parseInt(process.env.PORT || '7001', 10) || 7001;
  const storageRegion = process.env.S3_REGION || 'us-east-1';
  const locationMinIntervalS = intFromEnv('USERS_LOCATION_MIN_INTERVAL_S', -1);
  return {
    port,
    nodeEnv: process.env.NODE_ENV || 'development',
    appEnv,
    publicWebUrl: publicWebOrigin(process.env.PUBLIC_WEB_URL),
    // Public origin of this API, for links that must hit it directly (List-Unsubscribe).
    publicApiUrl: strFromEnv('PUBLIC_API_URL', `http://localhost:${port}`).replace(/\/+$/, ''),
    corsAllowedOrigins: process.env.CORS_ALLOWED_ORIGINS || 'http://localhost:3001',
    // How long a graceful shutdown may take before the process exits on its own.
    shutdownTimeoutMs: intFromEnv('SHUTDOWN_TIMEOUT_MS', 15_000),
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
      // Namespace for every key, queue and pub/sub channel, so several apps can share one Redis
      // (and one DB). Empty keeps the unprefixed names. Example: `hf:`.
      keyPrefix: process.env.REDIS_KEY_PREFIX || '',
    },
    jwt: {
      // RS256: private key for signing, public key for verification (base64-encoded PEM)
      privateKey: Buffer.from(process.env.JWT_PRIVATE_KEY || '', 'base64').toString('utf8'),
      publicKey: Buffer.from(process.env.JWT_PUBLIC_KEY || '', 'base64').toString('utf8'),
      // Seconds. `JWT_EXPIRES_IN` is the pre-NOL-107 name, read for one release.
      expiresIn: intFromEnv(['JWT_EXPIRES_IN_S', 'JWT_EXPIRES_IN'], 86400) || 86400,
    },
    // SMS for phone sign-in (ACC-150..155). `stub` logs the code and is refused in production;
    // `email` (demo / staging) mails each SMS to `<E.164 digits>@<emailDomain>`, refused with
    // APP_ENV=production or a non catch-all SMTP_HOST.
    sms: {
      provider: process.env.SMS_PROVIDER || (process.env.NODE_ENV === 'production' ? 'twilio' : 'stub'),
      // Unset = `SMS_SANDBOX_DEFAULT_EMAIL_DOMAIN` of @repo/core (`phone.test`), applied by `smsSandboxAddress`.
      emailDomain: strFromEnv('SMS_EMAIL_DOMAIN') || undefined,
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
    // One secret per purpose, required in production (env-validation.ts). Never change
    // `banList` or `marketingUnsubscribe` once in use: stored hashes and sent links depend on them.
    secrets: {
      // ACC-5: HMAC key of OTP code hashes.
      otp: secretFromEnv('AUTH_OTP_SECRET', 'otp'),
      // ACC-70: HMAC key of the ban list and the underage block; both lists hash alike.
      banList: secretFromEnv('BAN_LIST_SECRET', 'ban-list'),
      // SAF-49: pepper of contact-block hashes, shared with devices. Its version is
      // `CONTACT_BLOCK_RULES.pepperVersion`; `CONTACT_BLOCK_PEPPER_V1` is the pre-NOL-107 name.
      contactBlockPepper: secretFromEnv(
        ['CONTACT_BLOCK_PEPPER', 'CONTACT_BLOCK_PEPPER_V1'],
        'contact-pepper',
      ),
      // MKT-16: HMAC key of marketing unsubscribe tokens.
      marketingUnsubscribe: secretFromEnv('MARKETING_UNSUBSCRIBE_SECRET', 'marketing-unsubscribe'),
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
      region: storageRegion,
      bucket: process.env.S3_BUCKET || '',
      accessKeyId: process.env.S3_ACCESS_KEY_ID || '',
      secretAccessKey: process.env.S3_SECRET_ACCESS_KEY || '',
      forcePathStyle: process.env.S3_FORCE_PATH_STYLE === 'true' || undefined,
      presignTtlS: parseInt(process.env.S3_PRESIGN_TTL_S || '900', 10),
      // Prepended to every object key so dev machines can share one bucket
      // (`dev/<name>/`). Normalised to end with a single `/`; empty = no prefix.
      keyPrefix: normalizeKeyPrefix(process.env.S3_KEY_PREFIX),
      // Optional CDN origin in front of the bucket: photo URLs become `<cdnUrl>/<key>` instead of presigned.
      photoCdnUrl: strFromEnv('PHOTO_CDN_URL').replace(/\/+$/, '') || undefined,
    },
    // Outgoing mail over SMTP (Mailpit in dev) and email provider events.
    mail: {
      // Default (transactional) sender; other channels are `<CHANNEL>_MAIL_FROM`.
      from: strFromEnv('MAIL_FROM', 'Heart Flint <no-reply@heartflint.app>'),
      // MKT-14: marketing sender; unset = the default sender.
      marketingFrom: strFromEnv('MARKETING_MAIL_FROM') || undefined,
      // APP-17: inbox that receives every support request; unset = saved but not mailed.
      supportInbox: strFromEnv('SUPPORT_INBOX_EMAIL'),
      smtp: {
        host: strFromEnv('SMTP_HOST', 'localhost'),
        port: intFromEnv('SMTP_PORT', 1025) || 1025,
        user: strFromEnv('SMTP_USER'),
        // `SMTP_PASS` is the pre-NOL-107 name, read for one release.
        password: strFromEnv(['SMTP_PASSWORD', 'SMTP_PASS']),
        secure: process.env.SMTP_SECURE === 'true',
      },
      // Shared secret the provider sends in `x-email-webhook-secret`; empty = webhook refused.
      webhookSecret: strFromEnv('EMAIL_WEBHOOK_SECRET'),
      // MKT-20: SNS topics allowed to post SES events; empty disables the endpoint.
      sesSnsTopicArns: listFromEnv('SES_SNS_TOPIC_ARNS'),
    },
    // Expo push service (NTF-1). Optional access token for enhanced push security.
    push: {
      expoAccessToken: strFromEnv('EXPO_ACCESS_TOKEN') || undefined,
    },
    analytics: {
      // ENG-9: empty key disables PostHog.
      posthogKey: strFromEnv('POSTHOG_KEY'),
      posthogHost: strFromEnv('POSTHOG_HOST', 'https://eu.i.posthog.com'),
    },
    users: {
      // Minimum seconds between stored location updates; `undefined` = the users module rule.
      locationMinIntervalS: locationMinIntervalS >= 0 ? locationMinIntervalS : undefined,
    },
    // Spotify on profiles (PRO-160..167). Empty client id = the dev stub.
    spotify: {
      clientId: strFromEnv('SPOTIFY_CLIENT_ID'),
      clientSecret: strFromEnv('SPOTIFY_CLIENT_SECRET'),
      redirectUri: strFromEnv('SPOTIFY_REDIRECT_URI', 'http://127.0.0.1:7001/api/oauth/spotify/callback'),
    },
    chats: {
      // CHA-70: empty key = the stub GIF provider.
      giphyApiKey: strFromEnv('GIPHY_API_KEY'),
      // CHA-104..106: empty url = the stub video provider.
      livekit: {
        url: strFromEnv('LIVEKIT_URL'),
        apiKey: strFromEnv('LIVEKIT_API_KEY'),
        apiSecret: strFromEnv('LIVEKIT_API_SECRET'),
      },
      // CHA-62, CHA-63: `wordlist` | `http`.
      offensiveText: {
        provider: strFromEnv('OFFENSIVE_TEXT_PROVIDER', 'wordlist'),
        url: strFromEnv('OFFENSIVE_TEXT_URL'),
        threshold: positiveFromEnv('OFFENSIVE_TEXT_THRESHOLD') ?? 0.8,
      },
    },
    // Providers are `stub` by default outside production and `rekognition` in production.
    moderation: {
      photoScreening: {
        provider: strFromEnv('PHOTO_SCREENING_PROVIDER', appEnv === 'production' ? 'rekognition' : 'stub'),
        // `undefined` = `SCREENING_DEFAULTS` (MOD-29).
        rejectAt: positiveFromEnv('PHOTO_SCREENING_REJECT_AT'),
        reviewAt: positiveFromEnv('PHOTO_SCREENING_REVIEW_AT'),
        rejectLabels: listFromEnv('PHOTO_SCREENING_REJECT_LABELS'),
      },
      videoScreening: {
        provider: strFromEnv('VIDEO_SCREENING_PROVIDER', appEnv === 'production' ? 'rekognition' : 'stub'),
      },
      faceVerification: {
        provider: strFromEnv('FACE_VERIFICATION_PROVIDER', appEnv === 'production' ? 'rekognition' : 'stub'),
        // MOD-68: opt-in automatic approval. `VERIFICATION_MODE=auto` is the pre-NOL-107 spelling.
        autoApprove:
          process.env.VERIFICATION_AUTO_APPROVE === 'true' || process.env.VERIFICATION_MODE === 'auto',
        // `undefined` = `VERIFICATION_RULES.autoApproveAt`.
        autoApproveAt: positiveFromEnv('VERIFICATION_AUTO_APPROVE_AT'),
      },
      // Empty keys = the AWS default credential chain.
      rekognition: {
        region: strFromEnv('REKOGNITION_REGION', storageRegion),
        accessKeyId: strFromEnv('REKOGNITION_ACCESS_KEY_ID'),
        secretAccessKey: strFromEnv('REKOGNITION_SECRET_ACCESS_KEY'),
      },
    },
    env: {
      isProduction: appEnv === 'production',
      isDevelopment: appEnv !== 'production',
      isTest: process.env.NODE_ENV === 'test',
    },
  };
};

export type IAppConfig = ReturnType<typeof configuration>;
