import { BullModule } from '@nestjs/bullmq';
import { Global, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { S3Module } from '@core/s3/s3.module';
import { QUEUE_NAMES } from '@queue/core';
import { MetricsProcessor } from '@queue/metrics/metrics.processor';
import { AdminTotpService } from './services/admin-totp.service';
import { AdminAccessService } from './services/admin-access.service';
import { AdminAccountsResolver } from './admin-accounts.resolver';
import { AdminAccountsService } from './services/admin-accounts.service';
import { AdminAuditLogService } from './services/admin-audit-log.service';
import { AdminAuditService } from './services/admin-audit.service';
import { AdminAuthResolver } from './admin-auth.resolver';
import { AdminAuthService } from './services/admin-auth.service';
import { AdminMetricsAggregationService } from './services/admin-metrics-aggregation.service';
import { AdminMetricsResolver } from './admin-metrics.resolver';
import { AdminMetricsService } from './services/admin-metrics.service';
import { AdminUsersResolver } from './admin-users.resolver';
import { AdminUsersService } from './services/admin-users.service';

/**
 * The admin console API: sign-in with TOTP, sessions apart from members', RBAC, member search and
 * detail, audit log, admin management, metrics dashboard. Global so `PermissionsGuard` (audits denials) and
 * `JwtStrategy` (resolves admin tokens) reach it, and so staff mutations anywhere record an audit
 * event through AdminAuditService.
 */
@Global()
@Module({
  imports: [
    S3Module,
    BullModule.registerQueue({ name: QUEUE_NAMES.metrics }),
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
    AdminTotpService,
    AdminAuthResolver,
    AdminUsersService,
    AdminAuditLogService,
    AdminUsersResolver,
    AdminAccountsService,
    AdminAccountsResolver,
    AdminMetricsService,
    AdminMetricsResolver,
    AdminMetricsAggregationService,
    MetricsProcessor,
  ],
  exports: [AdminAuditService, AdminAccessService, AdminAuthService],
})
export class AdminModule {}
