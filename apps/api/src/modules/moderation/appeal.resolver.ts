import { Args, Int, Mutation, Query, Resolver } from '@nestjs/graphql';
import { PermissionKey } from '@repo/core';
import type { StaffPrincipal } from '@core/auth/principals';
import { CurrentUser } from '@core/decorators/current-user.decorator';
import { PoliciesGuard } from '@core/guards/policies.guard';
import { PublicRateLimit } from '@core/rate-limit/public-rate-limit.guard';
import { AdminAccessService } from '../admin/admin-access.service';
import { ClientMetaParam } from '../auth/decorators/client-meta.decorator';
import type { ClientMeta } from '../auth/services/session.service';
import { AppealQueueItem, AppealQueuePage, BanAppeal, DecideBanAppealInput, SubmitBanAppealInput } from './dtos/appeal.dto';
import { AppealDecision, AppealStatus, MODERATION_RULES } from './moderation.constants';
import { AppealsService } from './services/appeals.service';

/** Ban and suspension appeals (moderation.md Appeals). */
@Resolver()
export class AppealResolver {
  constructor(
    private readonly appeals: AppealsService,
    private readonly access: AdminAccessService,
  ) {}

  /** MOD-82: no session; the appeal token from the refused sign-in proves who is appealing. */
  @PublicRateLimit('moderation.submitBanAppeal', {
    windowSeconds: MODERATION_RULES.appealRateWindowS,
    max: MODERATION_RULES.appealRateMax,
  })
  @Mutation(() => BanAppeal)
  submitBanAppeal(@Args('input') input: SubmitBanAppealInput, @ClientMetaParam() meta: ClientMeta) {
    return this.appeals.submit(input, meta);
  }

  @PoliciesGuard({ permissions: [PermissionKey.REPORT_READ] })
  @Query(() => AppealQueuePage)
  appealQueue(
    @Args('status', { type: () => AppealStatus, nullable: true }) status: AppealStatus | null,
    @Args('first', { type: () => Int, nullable: true }) first: number | null,
    @Args('after', { type: () => String, nullable: true }) after: string | null,
  ) {
    return this.appeals.queue(status, first ?? undefined, after);
  }

  /** MOD-85: an overturn runs `restore`, so it also needs `user:restore`. */
  @PoliciesGuard({ permissions: [PermissionKey.REPORT_RESOLVE] })
  @Mutation(() => AppealQueueItem)
  async decideBanAppeal(
    @CurrentUser() user: StaffPrincipal,
    @Args('input') input: DecideBanAppealInput,
    @ClientMetaParam() meta: ClientMeta,
  ) {
    if (input.decision === AppealDecision.OVERTURN) await this.access.require(user, PermissionKey.USER_RESTORE, 'decideBanAppeal');
    return this.appeals.decide(user.id, input, meta);
  }
}
