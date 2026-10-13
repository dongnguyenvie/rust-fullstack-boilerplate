import { Args, Query, Resolver } from '@nestjs/graphql';
import { PermissionKey } from '@repo/core';
import { CurrentUser } from '@core/decorators/current-user.decorator';
import { PoliciesGuard } from '@core/guards/policies.guard';
import type { StaffPrincipal } from '@core/auth/principals';
import { AdminMetricsService } from './services/admin-metrics.service';
import { AdminMetricsInput, AdminMetricsOutput } from './dtos/admin-metrics.dto';

/** Metrics dashboard (ADM-40..48): `metrics:read`, plus `revenue:read` for revenue. */
@Resolver()
export class AdminMetricsResolver {
  constructor(private readonly metrics: AdminMetricsService) {}

  @PoliciesGuard({ permissions: [PermissionKey.METRICS_READ] })
  @Query(() => AdminMetricsOutput)
  adminMetrics(@Args('input') input: AdminMetricsInput, @CurrentUser() admin: StaffPrincipal) {
    return this.metrics.metrics(admin, input);
  }
}
