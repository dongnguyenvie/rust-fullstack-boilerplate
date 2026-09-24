import { Global, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { TwoFactorModule } from '../two-factor/two-factor.module';
import { AdminAccessService } from './admin-access.service';
import { AdminAccountsResolver } from './admin-accounts.resolver';
import { AdminAccountsService } from './admin-accounts.service';
import { AdminAuditLogService } from './admin-audit-log.service';
import { AdminAuditService } from './admin-audit.service';
import { AdminAuthResolver } from './admin-auth.resolver';
import { AdminAuthService } from './admin-auth.service';
import { AdminUsersResolver } from './admin-users.resolver';
import { AdminUsersService } from './admin-users.service';

/**
 * The admin console API: sign-in with TOTP, sessions apart from members', RBAC, member search and
 * detail, audit log, admin management. Global so `PermissionsGuard` (audits denials) and
 * `JwtStrategy` (resolves admin tokens) reach it, and so staff mutations anywhere record an audit
 * event through AdminAuditService.
 */
@Global()
@Module({
  imports: [
    TwoFactorModule,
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
    AdminAuditService,
    AdminAccessService,
    AdminAuthService,
    AdminAuthResolver,
    AdminUsersService,
    AdminAuditLogService,
    AdminUsersResolver,
    AdminAccountsService,
    AdminAccountsResolver,
  ],
  exports: [AdminAuditService, AdminAccessService, AdminAuthService],
})
export class AdminModule {}
