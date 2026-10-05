import { Args, Int, Mutation, Query, Resolver } from '@nestjs/graphql';
import { ModerationErrorCode, PermissionKey, Privilege } from '@repo/core';
import { CurrentUser } from '@core/decorators/current-user.decorator';
import { PoliciesGuard } from '@core/guards/policies.guard';
import { ClientMetaParam } from '../auth/decorators/client-meta.decorator';
import type { ClientMeta } from '../auth/services/session.service';
import { AppealQueueItem, AppealQueuePage, BanAppeal, DecideBanAppealInput, SubmitBanAppealInput } from './dtos/appeal.dto';
import { AppealDecision, AppealStatus } from './moderation.constants';
import { ModerationError } from './moderation.errors';
import { AppealsService } from './services/appeals.service';

/** Set by `PermissionsGuard` on the request user. */
interface StaffPrincipal {
  id: string;
  privileges?: number[];
  permissions?: string[];
}

/** Ban and suspension appeals (moderation.md Appeals). */
@Resolver()
export class AppealResolver {
  constructor(private readonly appeals: AppealsService) {}

  /** MOD-82: no session; the appeal token from the refused sign-in proves who is appealing. */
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
  decideBanAppeal(
    @CurrentUser() user: StaffPrincipal,
    @Args('input') input: DecideBanAppealInput,
    @ClientMetaParam() meta: ClientMeta,
  ) {
    const canRestore =
      !!user.privileges?.includes(Privilege.SUPER_ADMIN) || !!user.permissions?.includes(PermissionKey.USER_RESTORE);
    if (input.decision === AppealDecision.OVERTURN && !canRestore) throw new ModerationError(ModerationErrorCode.PERMISSION_REQUIRED);
    return this.appeals.decide(user.id, input, meta);
  }
}
