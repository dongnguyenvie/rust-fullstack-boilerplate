import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash } from 'crypto';
import { AuthErrorCode } from '@repo/core';
import { AuthError } from '@core/auth/auth.errors';
import { SMS_PROVIDER, type SmsProvider } from '../providers/sms.provider';
import { parsePhone, type ParsedPhone } from '../utils/phone.util';
import { OtpLimit, OtpService } from './otp.service';

const NUMBER_DAILY_CAP = 5;
const IP_HOURLY_CAP = 10;
const IP_DAILY_CAP = 30;
const PREFIX_HOURLY_CAP = 60;
const PREFIX_DAILY_CAP = 300;
const COUNTRY_DAILY_CAP = 2000;

const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');

/** SMS one-time codes (ACC-150..155): the OTP rules of `OtpService` plus SMS-pumping limits. */
@Injectable()
export class PhoneOtpService {
  private readonly logger = new Logger(PhoneOtpService.name);

  constructor(
    private readonly otp: OtpService,
    private readonly config: ConfigService,
    @Inject(SMS_PROVIDER) private readonly sms: SmsProvider,
  ) {}

  allowedCountries(): string[] {
    return this.config.get<string[]>('sms.allowedCountries') ?? ['VN'];
  }

  parse(raw: string, defaultCountry?: string): ParsedPhone {
    return parsePhone(raw, this.allowedCountries(), defaultCountry);
  }

  async request(raw: string, defaultCountry: string | undefined, locale: 'en' | 'vi', ip: string) {
    const phone = this.parse(raw, defaultCountry);
    const half = (cap: number) => Math.ceil(cap / 2);
    const limits: OtpLimit[] = [
      { key: `rl:sms-ip-h:${sha256(ip)}`, limit: IP_HOURLY_CAP, windowS: 3600 },
      { key: `rl:sms-ip-d:${sha256(ip)}`, limit: IP_DAILY_CAP, windowS: 86_400 },
      { key: `rl:sms-num:${sha256(phone.e164)}`, limit: NUMBER_DAILY_CAP, windowS: 86_400 },
      {
        key: `rl:sms-pre-h:${phone.prefix}`,
        limit: PREFIX_HOURLY_CAP,
        windowS: 3600,
        alertAt: half(PREFIX_HOURLY_CAP),
        alertLabel: `prefix=${phone.prefix} hour`,
      },
      {
        key: `rl:sms-pre-d:${phone.prefix}`,
        limit: PREFIX_DAILY_CAP,
        windowS: 86_400,
        alertAt: half(PREFIX_DAILY_CAP),
        alertLabel: `prefix=${phone.prefix} day`,
      },
      {
        key: `rl:sms-cc:${phone.country}`,
        limit: COUNTRY_DAILY_CAP,
        windowS: 86_400,
        alertAt: half(COUNTRY_DAILY_CAP),
        alertLabel: `country=${phone.country} day`,
      },
    ];
    const challenge = await this.otp.issue(phone.e164, limits, async (code) => {
      const body = this.message(code, locale);
      try {
        await this.sms.send(phone.e164, body, locale);
      } catch (error) {
        // The member can retry after the cooldown; the code is never part of the log line.
        this.logger.error(`sms_failed country=${phone.country} ${(error as Error).message}`);
        throw new AuthError(AuthErrorCode.RATE_LIMITED, { retryAfterSeconds: 60 });
      }
    });
    return { challengeId: challenge.challengeId, resendAvailableAt: challenge.resendAvailableAt, phone };
  }

  /** Checks the code and returns the E.164 number it was sent to. */
  verify(challengeId: string, code: string): Promise<string> {
    return this.otp.verify(challengeId, code);
  }

  /**
   * ACC-158: tells the old number its account moved to another one. Best effort:
   * a failure is logged and never fails the change. Only the last 2 digits of the new number are shown.
   */
  async sendChangedNotice(previousE164: string, newE164: string, locale: 'en' | 'vi'): Promise<void> {
    const tail = newE164.slice(-2);
    const body =
      locale === 'vi'
        ? `Số điện thoại của tài khoản Heart Flint đã được đổi sang số kết thúc bằng ${tail}. Nếu không phải bạn, hãy liên hệ hỗ trợ.`
        : `Your Heart Flint account phone number was changed to one ending in ${tail}. If this wasn't you, contact support.`;
    try {
      await this.sms.send(previousE164, body, locale);
    } catch (error) {
      this.logger.warn(`sms_change_notice_failed ${(error as Error).message}`);
    }
  }

  private message(code: string, locale: 'en' | 'vi'): string {
    return locale === 'vi'
      ? `${code} là mã Heart Flint của bạn. Mã có hiệu lực trong 10 phút.`
      : `${code} is your Heart Flint code. It expires in 10 minutes.`;
  }
}
