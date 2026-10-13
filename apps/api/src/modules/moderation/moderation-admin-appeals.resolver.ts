import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { PermissionKey } from '@repo/core';
import type { StaffPrincipal } from '@core/auth/principals';
import { CurrentUser } from '@core/decorators/current-user.decorator';
import { PoliciesGuard } from '@core/guards/policies.guard';
import { AdminAccessService } from '@modules/admin/services/admin-access.service';
import { ClientMetaParam } from '@modules/auth/decorators/client-meta.decorator';
import type { ClientMeta } from '@modules/auth/services/session.service';
import { AdminAppealQueueInput } from './dtos/admin-appeal-queue.input';
import { AdminAppealQueueOutput } from './dtos/admin-appeal-queue.output';
import { AdminDecideBanAppealInput } from './dtos/admin-decide-ban-appeal.input';
import { AdminDecideBanAppealOutput } from './dtos/admin-decide-ban-appeal.output';
import { AppealDecision } from './moderation.constants';
import { AppealsService } from './services/appeals.service';

/** Ban and suspension appeals (moderation.md Appeals): the moderator queue. The member side is `AppealResolver`. */
@Resolver()
export class AdminAppealResolver {
  constructor(
    private readonly appeals: AppealsService,
    private readonly access: AdminAccessService,
  ) {}

  @PoliciesGuard({ permissions: [PermissionKey.REPORT_READ] })
  @Query(() => AdminAppealQueueOutput)
  adminAppealQueue(@Args('input') input: AdminAppealQueueInput): Promise<AdminAppealQueueOutput> {
    return this.appeals.queue(input.status ?? null, input.first, input.after);
  }

  /** MOD-85: an overturn runs `restore`, so it also needs `user:restore`. */
  @PoliciesGuard({ permissions: [PermissionKey.REPORT_RESOLVE] })
  @Mutation(() => AdminDecideBanAppealOutput)
  async adminDecideBanAppeal(
    @CurrentUser() user: StaffPrincipal,
    @Args('input') input: AdminDecideBanAppealInput,
    @ClientMetaParam() meta: ClientMeta,
  ): Promise<AdminDecideBanAppealOutput> {
    if (input.decision === AppealDecision.OVERTURN) await this.access.require(user, PermissionKey.USER_RESTORE, 'adminDecideBanAppeal');
    return { appeal: await this.appeals.decide(user.id, input, meta) };
  }
}
