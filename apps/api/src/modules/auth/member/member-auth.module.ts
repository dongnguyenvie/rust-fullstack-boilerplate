import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AppConfigModule } from '@modules/app-config';
import { AppleGrantService } from '../services/apple-grant.service';
import { ConsentService } from '../services/consent.service';
import { IdentityTokenService } from '../services/identity-token.service';
import { OtpService } from '../services/otp.service';
import { PhoneOtpService } from '../services/phone-otp.service';
import { SMS_PROVIDER } from '../providers/sms.provider';
import { StubSmsProvider } from '../providers/stub-sms.provider';
import { TwilioSmsProvider } from '../providers/twilio-sms.provider';
import { CONSENT_CHECKER } from '@core/auth/consent.port';
import { MemberAuthResolver } from './member-auth.resolver';
import { MemberAuthService } from './member-auth.service';
import { AuthAnalyticsListener } from '../auth-analytics.listener';

/**
 * Member sign-in (OTP, Apple, Google, consent, ban list). Global so other modules reach its
 * services and `ConsentGuard` gets `CONSENT_CHECKER`. Sessions and `@MemberGuard()` are
 * `@core/auth` (`SessionModule`).
 */
@Global()
@Module({
  imports: [
    AppConfigModule,
  ],
  providers: [
    AuthAnalyticsListener,
    OtpService,
    PhoneOtpService,
    StubSmsProvider,
    TwilioSmsProvider,
    {
      provide: SMS_PROVIDER,
      inject: [ConfigService, StubSmsProvider, TwilioSmsProvider],
      useFactory: (config: ConfigService, stub: StubSmsProvider, twilio: TwilioSmsProvider) => {
        const name = config.get<string>('sms.provider');
        if (name === 'twilio') return twilio;
        // ACC-155: the stub logs codes, so a production boot with it must fail.
        if (config.get<string>('nodeEnv') === 'production')
          throw new Error('SMS_PROVIDER=stub is not allowed in production');
        return stub;
      },
    },
    IdentityTokenService,
    AppleGrantService,
    ConsentService,
    { provide: CONSENT_CHECKER, useExisting: ConsentService },
    MemberAuthService,
    MemberAuthResolver,
  ],
  exports: [
    ConsentService,
    CONSENT_CHECKER,
    OtpService,
    PhoneOtpService,
    IdentityTokenService,
    AppleGrantService,
    MemberAuthService,
  ],
})
export class MemberAuthModule {}
