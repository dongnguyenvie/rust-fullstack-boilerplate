import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash, createHmac, randomInt, randomUUID, timingSafeEqual } from 'crypto';
import { AuthErrorCode, OTP } from '@repo/core';
import { RedisService } from '@core/redis/redis.service';
import { RateLimiterService } from '@core/rate-limit/rate-limiter.service';
import { EMAIL_SERVICE, IEmailService } from '@core/email/email.service.interface';
import { AuthError } from '@core/auth/auth.errors';
import { isValidEmail, normalizeEmail } from '@shared/utils/email.util';

const OTP_TTL_S = OTP.ttlMinutes * 60;
const COOLDOWN_S = OTP.resendCooldownSeconds;
const MAX_ATTEMPTS = OTP.maxAttempts;
const EMAIL_DAILY_CAP = OTP.perEmailPerDay;
const IP_HOURLY_CAP = OTP.perIpPerHour;

const challengeKey = (id: string) => `otp:ch:${id}`;
const attemptsKey = (id: string) => `otp:att:${id}`;
const activeKey = (email: string) => `otp:active:${sha256(email)}`;
const cooldownKey = (email: string) => `otp:cd:${sha256(email)}`;

function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

export interface OtpLimit {
  key: string;
  limit: number;
  windowS: number;
  /** Logs `sms_spike` once when the counter reaches this value (ACC-154). */
  alertAt?: number;
  alertLabel?: string;
}

interface StoredChallenge {
  email: string;
  hash: string;
}

/** Email one-time codes (ACC-1 to ACC-11). State lives in Redis only. */
@Injectable()
export class OtpService {
  private readonly logger = new Logger(OtpService.name);

  constructor(
    private readonly redis: RedisService,
    private readonly rateLimiter: RateLimiterService,
    private readonly config: ConfigService,
    @Inject(EMAIL_SERVICE) private readonly email: IEmailService,
  ) {}

  async request(rawEmail: string, locale: 'en' | 'vi', ip: string) {
    const email = normalizeEmail(rawEmail);
    if (!isValidEmail(email)) throw new AuthError(AuthErrorCode.INVALID_EMAIL);
    return this.issue(
      email,
      [
        { key: `rl:otp-ip:${sha256(ip)}`, limit: IP_HOURLY_CAP, windowS: 3600 },
        { key: `rl:otp-email:${sha256(email)}`, limit: EMAIL_DAILY_CAP, windowS: 86_400 },
      ],
      (code) => this.email.sendOtp(email, code, OTP_TTL_S / 60, locale),
    );
  }

  /**
   * Creates a challenge for any subject (an email, or an E.164 phone number): cooldown,
   * the caller's rate limits, one open challenge per subject (ACC-8), then delivery.
   */
  async issue(subject: string, limits: OtpLimit[], send: (code: string) => Promise<unknown>) {
    const client = this.redis.getClient();
    const cooldownLeft = await client.ttl(cooldownKey(subject));
    if (cooldownLeft > 0)
      throw new AuthError(AuthErrorCode.OTP_COOLDOWN, { retryAfterSeconds: cooldownLeft });

    for (const limit of limits) await this.consumeOrThrow(limit);

    const locked = await client.set(cooldownKey(subject), '1', 'EX', COOLDOWN_S, 'NX');
    if (locked !== 'OK') throw new AuthError(AuthErrorCode.OTP_COOLDOWN, { retryAfterSeconds: COOLDOWN_S });

    // ACC-8: a new code kills every earlier open challenge for the subject.
    const previous = await client.get(activeKey(subject));
    if (previous) await client.del(challengeKey(previous), attemptsKey(previous));

    const challengeId = randomUUID();
    const code = randomInt(0, 10 ** OTP.codeLength)
      .toString()
      .padStart(OTP.codeLength, '0');
    const stored: StoredChallenge = { email: subject, hash: this.hash(challengeId, code) };
    await client
      .multi()
      .set(challengeKey(challengeId), JSON.stringify(stored), 'EX', OTP_TTL_S)
      .set(activeKey(subject), challengeId, 'EX', OTP_TTL_S)
      .exec();

    await send(code);
    return {
      challengeId,
      resendAvailableAt: new Date(Date.now() + COOLDOWN_S * 1000),
      expiresInMinutes: OTP_TTL_S / 60,
    };
  }

  /** Checks the code and burns the challenge. Returns the verified subject (email or E.164 phone). */
  async verify(challengeId: string, code: string): Promise<string> {
    const client = this.redis.getClient();
    const raw = await client.get(challengeKey(challengeId));
    if (!raw) throw new AuthError(AuthErrorCode.OTP_EXPIRED);
    const stored = JSON.parse(raw) as StoredChallenge;

    const attempts = await client.incr(attemptsKey(challengeId));
    if (attempts === 1) await client.expire(attemptsKey(challengeId), OTP_TTL_S);
    if (attempts > MAX_ATTEMPTS) throw new AuthError(AuthErrorCode.OTP_LOCKED);

    const expected = Buffer.from(stored.hash, 'hex');
    const actual = Buffer.from(this.hash(challengeId, code.trim()), 'hex');
    if (!timingSafeEqual(expected, actual)) {
      if (attempts >= MAX_ATTEMPTS) {
        await client.del(challengeKey(challengeId));
        throw new AuthError(AuthErrorCode.OTP_LOCKED);
      }
      throw new AuthError(AuthErrorCode.OTP_INVALID, { attemptsLeft: MAX_ATTEMPTS - attempts });
    }

    // DEL returns 1 for exactly one caller, which makes the code single-use under concurrency.
    const burned = await client.del(challengeKey(challengeId));
    if (burned !== 1) throw new AuthError(AuthErrorCode.OTP_EXPIRED);
    await client.del(attemptsKey(challengeId));
    return stored.email;
  }

  /** ACC-5: HMAC-SHA256(serverSecret, challengeId + code), hex. */
  private hash(challengeId: string, code: string): string {
    return createHmac('sha256', this.secret())
      .update(challengeId + code)
      .digest('hex');
  }

  private secret(): string {
    return this.config.getOrThrow<string>('secrets.otp');
  }

  private async consumeOrThrow({ key, limit, windowS, alertAt, alertLabel }: OtpLimit) {
    const client = this.redis.getClient();
    if (await this.rateLimiter.consume(key, limit, windowS)) {
      if (alertAt !== undefined && Number(await client.get(key)) === alertAt) {
        this.logger.error(`sms_spike ${alertLabel ?? key} reached ${alertAt}/${limit} in ${windowS}s`);
      }
      return;
    }
    const ttl = await client.ttl(key);
    throw new AuthError(AuthErrorCode.RATE_LIMITED, { retryAfterSeconds: ttl > 0 ? ttl : windowS });
  }
}
