import { Global, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { ConsentGuard, MemberAuthGuard } from '../guards/member-auth.guard';
import { MemberJwtStrategy } from './member-jwt.strategy';
import { SessionService } from './session.service';

/**
 * Member sessions and the `@MemberGuard()` plumbing (ACC-30..39). Global so any feature module
 * can use `@MemberGuard()` and `SessionService.revokeAllForUser` (suspension / ban / deletion)
 * without importing it. `ConsentGuard` reads `CONSENT_CHECKER`, bound by the auth module.
 */
@Global()
@Module({
  imports: [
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
  providers: [SessionService, MemberJwtStrategy, MemberAuthGuard, ConsentGuard],
  exports: [SessionService, MemberAuthGuard, ConsentGuard],
})
export class SessionModule {}
