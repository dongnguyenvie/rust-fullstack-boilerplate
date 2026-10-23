import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import type { MemberPrincipal } from '@core/auth/principals';
import { CurrentUser } from '@core/decorators/current-user.decorator';
import { MemberGuard } from '@core/guards/member-auth.guard';
import { AcknowledgeModerationNoticeInput } from './dtos/acknowledge-moderation-notice.input';
import { AcknowledgeModerationNoticeOutput } from './dtos/acknowledge-moderation-notice.output';
import { MyModerationNoticesOutput } from './dtos/my-moderation-notices.output';
import { ModerationNoticesService } from './services/moderation-notices.service';

/** The member side of sanctions: warnings shown once on next open. The staff side is `ModerationResolver`. */
@Resolver()
export class ModerationNoticesResolver {
  constructor(private readonly notices: ModerationNoticesService) {}

  /** Warnings to show once on next open, with the Community Guidelines link. */
  @MemberGuard()
  @Query(() => MyModerationNoticesOutput)
  async myModerationNotices(@CurrentUser() user: MemberPrincipal): Promise<MyModerationNoticesOutput> {
    return { notices: await this.notices.notices(user.id) };
  }

  @MemberGuard()
  @Mutation(() => AcknowledgeModerationNoticeOutput)
  async acknowledgeModerationNotice(
    @CurrentUser() user: MemberPrincipal,
    @Args('input') input: AcknowledgeModerationNoticeInput,
  ): Promise<AcknowledgeModerationNoticeOutput> {
    return { ok: await this.notices.acknowledge(user.id, input.id) };
  }
}
