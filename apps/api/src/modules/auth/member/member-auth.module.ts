import { Global, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { AppConfigModule } from '@modules/app-config/app-config.module';
import { AppleGrantService } from '../services/apple-grant.service';
import { ModerationAppealOffers } from '@modules/moderation/providers/appeal-offers.provider';
import { ModerationBanListChecker } from '@modules/moderation/services/ban-list.checker';
import { BAN_LIST_CHECKER } from '../services/ban-list.checker';
import { ConsentService } from '../services/consent.service';
import { SANCTION_APPEALS } from '../providers/sanction-appeals.provider';
import { IdentityTokenService } from '../services/identity-token.service';
import { OtpService } from '../services/otp.service';
import { PhoneOtpService } from '../services/phone-otp.service';
import { SMS_PROVIDER } from '../providers/sms.provider';
import { StubSmsProvider } from '../providers/stub-sms.provider';
import { TwilioSmsProvider } from '../providers/twilio-sms.provider';
import { SessionService } from '../services/session.service';
import { ConsentGuard, MemberAuthGuard } from '@core/guards/member-auth.guard';
import { MemberJwtStrategy } from '../strategies/member-jwt.strategy';
import { MemberAuthResolver } from './member-auth.resolver';
import { MemberAuthService } from './member-auth.service';

/**
 * Member sign-in and sessions. Global so any feature module can use `@MemberGuard()` and
 * `SessionService.revokeAllForUser` (suspension / ban / deletion) without importing it.
 */
@Global()
@Module({
  imports: [
    AppConfigModule,
    PassportModule.register({ defaultStrategy: 'member-jwt' }),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        privateKey: config.get<string>('jwt.privateKey'),
        publicKey: config.get<string>('jwt.publicKey'),
        signOptions: { algorithm: 'RS256' },
      }),
    }),
  ],
  providers: [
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
    SessionService,
    ConsentService,
    MemberAuthService,
    MemberAuthResolver,
    MemberJwtStrategy,
    MemberAuthGuard,
    ConsentGuard,
    // The moderation ban list (ACC-70..73); it needs only global providers.
    { provide: BAN_LIST_CHECKER, useClass: ModerationBanListChecker },
    // MOD-81: the appeal token on a banned / suspended sign-in; same constraint.
    { provide: SANCTION_APPEALS, useClass: ModerationAppealOffers },
  ],
  exports: [
    SessionService,
    ConsentService,
    OtpService,
    PhoneOtpService,
    IdentityTokenService,
    AppleGrantService,
    MemberAuthService,
    MemberAuthGuard,
    ConsentGuard,
    BAN_LIST_CHECKER,
  ],
})
export class MemberAuthModule {}
