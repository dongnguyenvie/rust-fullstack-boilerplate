import { Global, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { AppConfigModule } from '../../app-config/app-config.module';
import { AppleGrantService } from '../services/apple-grant.service';
import { ModerationBanListChecker } from '../../moderation/services/ban-list-checker';
import { BAN_LIST_CHECKER } from '../services/ban-list';
import { ConsentService } from '../services/consent.service';
import { IdentityTokenService } from '../services/identity-token.service';
import { OtpService } from '../services/otp.service';
import { SessionService } from '../services/session.service';
import { ConsentGuard, MemberAuthGuard } from '../guards/member-auth.guard';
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
  ],
  exports: [SessionService, ConsentService, OtpService, IdentityTokenService, AppleGrantService, MemberAuthService, MemberAuthGuard, ConsentGuard, BAN_LIST_CHECKER],
})
export class MemberAuthModule {}
