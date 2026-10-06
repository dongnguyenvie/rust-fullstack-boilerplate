import { Args, ID, Mutation, Query, Resolver } from '@nestjs/graphql';
import type { MemberPrincipal } from '@core/auth/principals';
import { CurrentUser } from '@core/decorators/current-user.decorator';
import { MemberGuard } from '@core/guards/member-auth.guard';
import { ModerationNotice } from './dtos/moderation.dto';
import { ModerationActionsService } from './services/moderation-actions.service';

/** The member side of sanctions: warnings shown once on next open. The staff side is `ModerationResolver`. */
@Resolver()
export class ModerationNoticesResolver {
  constructor(private readonly actions: ModerationActionsService) {}

  /** Warnings to show once on next open, with the Community Guidelines link. */
  @MemberGuard()
  @Query(() => [ModerationNotice])
  myModerationNotices(@CurrentUser() user: MemberPrincipal) {
    return this.actions.notices(user.id);
  }

  @MemberGuard()
  @Mutation(() => Boolean)
  acknowledgeModerationNotice(@CurrentUser() user: MemberPrincipal, @Args('id', { type: () => ID }) id: string) {
    return this.actions.acknowledge(user.id, id);
  }
}
