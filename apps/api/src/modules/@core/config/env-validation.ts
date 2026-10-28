// Validates required env vars at application startup
import { plainToInstance } from 'class-transformer';
import { applyDecorators } from '@nestjs/common';
import {
  IsIn,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  ValidateIf,
  validateSync,
} from 'class-validator';

type Env = Record<string, string | undefined>;

const INTEGER = /^\d+$/;
const NUMBER = /^\d+(\.\d+)?$/;
const BOOLEAN = ['true', 'false'];
const SCREENING_PROVIDERS = ['stub', 'rekognition'];

/** Checks the value only when it is set: `.env.example` lists optional vars with empty values. */
const WhenSet = () => ValidateIf((_env: Env, value: unknown) => value !== undefined && value !== '');

/** Required when `when(env)` holds (a feature is switched on, or production); otherwise unchecked. */
const RequiredWhen = (when: (env: Env) => boolean, reason: string) =>
  applyDecorators(
    ValidateIf((env: Env) => when(env)),
    IsNotEmpty({ message: ({ property }) => `${property} is required ${reason}` }),
  );

const isProduction = (env: Env) => env.NODE_ENV === 'production';

/** A secret with no dev fallback in production (configuration.ts `secrets`). */
const ProductionSecret = (when: (env: Env) => boolean = isProduction) =>
  RequiredWhen(when, 'when NODE_ENV=production');

class EnvironmentVariables {
  @IsString()
  DATABASE_URL: string;

  @IsString()
  @IsOptional()
  REDIS_HOST: string;

  @IsNumber()
  @IsOptional()
  REDIS_PORT: number;

  @IsString()
  @IsOptional()
  REDIS_KEY_PREFIX?: string;

  @IsString()
  JWT_PRIVATE_KEY: string;

  @IsString()
  JWT_PUBLIC_KEY: string;

  @IsString()
  @IsOptional()
  PUBLIC_WEB_URL?: string;

  // Reverse-proxy hops in front of the API that Express may trust when it
  // derives `req.ip` from `x-forwarded-for` (rate-limit keys). A non-negative
  // integer only: a typo must not silently trust a client-written header.
  @Matches(/^\d+$/, { message: 'TRUST_PROXY_HOPS must be a non-negative integer' })
  @IsOptional()
  TRUST_PROXY_HOPS?: string;

  // ---- secrets (configuration.ts `secrets`): one per purpose, required in production ----

  @ProductionSecret()
  AUTH_OTP_SECRET?: string;

  @ProductionSecret()
  BAN_LIST_SECRET?: string;

  // `CONTACT_BLOCK_PEPPER_V1` (pre-NOL-107 name) satisfies it for one release.
  @ProductionSecret((env) => isProduction(env) && !env.CONTACT_BLOCK_PEPPER_V1)
  CONTACT_BLOCK_PEPPER?: string;

  @ProductionSecret()
  MARKETING_UNSUBSCRIBE_SECRET?: string;

  @ProductionSecret()
  APP_ENCRYPTION_KEY?: string;

  // ---- provider switches (`<FEATURE>_PROVIDER`) ----

  @IsIn(['stub', 'twilio', 'email'])
  @WhenSet()
  SMS_PROVIDER?: string;

  // ACC-155: mailbox domain of the `SMS_PROVIDER=email` demo sandbox.
  @Matches(/^[a-z0-9-]+(\.[a-z0-9-]+)+$/i, { message: 'SMS_EMAIL_DOMAIN must be a domain like phone.test' })
  @WhenSet()
  SMS_EMAIL_DOMAIN?: string;

  @RequiredWhen((env) => env.SMS_PROVIDER === 'twilio', 'when SMS_PROVIDER=twilio')
  TWILIO_ACCOUNT_SID?: string;

  @RequiredWhen((env) => env.SMS_PROVIDER === 'twilio', 'when SMS_PROVIDER=twilio')
  TWILIO_AUTH_TOKEN?: string;

  @IsIn(SCREENING_PROVIDERS)
  @WhenSet()
  PHOTO_SCREENING_PROVIDER?: string;

  @IsIn(SCREENING_PROVIDERS)
  @WhenSet()
  VIDEO_SCREENING_PROVIDER?: string;

  @IsIn(SCREENING_PROVIDERS)
  @WhenSet()
  FACE_VERIFICATION_PROVIDER?: string;

  @IsIn(['wordlist', 'http'])
  @WhenSet()
  OFFENSIVE_TEXT_PROVIDER?: string;

  @RequiredWhen((env) => env.OFFENSIVE_TEXT_PROVIDER === 'http', 'when OFFENSIVE_TEXT_PROVIDER=http')
  OFFENSIVE_TEXT_URL?: string;

  @RequiredWhen((env) => !!env.LIVEKIT_URL, 'when LIVEKIT_URL is set')
  LIVEKIT_API_KEY?: string;

  @RequiredWhen((env) => !!env.LIVEKIT_URL, 'when LIVEKIT_URL is set')
  LIVEKIT_API_SECRET?: string;

  // ---- flags ----

  @IsIn(BOOLEAN)
  @WhenSet()
  SMTP_SECURE?: string;

  @IsIn(BOOLEAN)
  @WhenSet()
  VERIFICATION_AUTO_APPROVE?: string;

  // ENG-488: `off` runs no BullMQ worker and registers no schedule in this API process (`src/worker.ts` does).
  @IsIn(['on', 'off'])
  @WhenSet()
  JOBS_WORKERS?: string;

  // ---- numbers (durations end in _S, _MS or _DAYS) ----

  @Matches(INTEGER) @WhenSet() SMTP_PORT?: string;
  @Matches(INTEGER) @WhenSet() JWT_EXPIRES_IN_S?: string;
  @Matches(INTEGER) @WhenSet() AUTH_ACCESS_TTL_S?: string;
  @Matches(INTEGER) @WhenSet() AUTH_REFRESH_TTL_DAYS?: string;
  @Matches(INTEGER) @WhenSet() AUTH_MAX_SESSIONS?: string;
  @Matches(INTEGER) @WhenSet() S3_PRESIGN_TTL_S?: string;
  @Matches(INTEGER) @WhenSet() SHUTDOWN_TIMEOUT_MS?: string;
  @Matches(INTEGER) @WhenSet() USERS_LOCATION_MIN_INTERVAL_S?: string;
  @Matches(NUMBER) @WhenSet() OFFENSIVE_TEXT_THRESHOLD?: string;
  @Matches(NUMBER) @WhenSet() PHOTO_SCREENING_REJECT_AT?: string;
  @Matches(NUMBER) @WhenSet() PHOTO_SCREENING_REVIEW_AT?: string;
  @Matches(NUMBER) @WhenSet() VERIFICATION_AUTO_APPROVE_AT?: string;
}

export function validate(config: Record<string, unknown>) {
  const validated = plainToInstance(EnvironmentVariables, config, {
    enableImplicitConversion: true,
  });
  const errors = validateSync(validated, { skipMissingProperties: false });

  if (errors.length > 0) {
    throw new Error(errors.toString());
  }
  return validated;
}
