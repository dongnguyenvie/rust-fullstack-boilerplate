import { BullModule } from '@nestjs/bullmq';
import { Global, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { S3Module } from '@core/s3/s3.module';
import { QUEUE_NAMES } from '@modules/@queue/core';
import { MetricsProcessor } from '@modules/@queue/metrics/metrics.processor';
import { AdminTotpHelper } from './admin-totp.helper';
import { AdminAccessService } from './admin-access.service';
import { AdminAccountsResolver } from './admin-accounts.resolver';
import { AdminAccountsService } from './admin-accounts.service';
import { AdminAuditLogService } from './admin-audit-log.service';
import { AdminAuditService } from './admin-audit.service';
import { AdminAuthResolver } from './admin-auth.resolver';
import { AdminAuthService } from './admin-auth.service';
import { AdminMetricsAggregationService } from './admin-metrics-aggregation.service';
import { AdminMetricsResolver } from './admin-metrics.resolver';
import { AdminMetricsService } from './admin-metrics.service';
import { AdminUsersResolver } from './admin-users.resolver';
import { AdminUsersService } from './admin-users.service';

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
    AdminTotpHelper,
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
