import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { CurrentUser } from '@core/decorators/current-user.decorator';
import { MemberGuard } from '@core/guards/member-auth.guard';
import type { MemberPrincipal } from '@core/auth/principals';
import { RewindOutput } from './dtos/rewind.output';
import { SentLikesInput } from './dtos/sent-likes.input';
import { SentLikesOutput } from './dtos/sent-likes.output';
import { SwipeInput } from './dtos/swipe.input';
import { SwipeLimitsOutput } from './dtos/swipe-limits.output';
import { SwipeOutput } from './dtos/swipe.output';
import { SentLikesService } from './services/sent-likes.service';
import { SwipeLimitsService } from './services/swipe-limits.service';
import { SwipeRewindService } from './services/swipe-rewind.service';
import { SwipesService } from './swipes.service';

@Resolver(() => SwipeOutput)
export class SwipesResolver {
  constructor(
    private readonly swipes: SwipesService,
    private readonly rewinds: SwipeRewindService,
    private readonly sent: SentLikesService,
    private readonly limits: SwipeLimitsService,
  ) {}

  /** DIS-25..43: idempotent for the same action; another action on a swiped card is `ALREADY_SWIPED`. */
  @MemberGuard()
  @Mutation(() => SwipeOutput)
  swipe(@CurrentUser() user: MemberPrincipal, @Args('input') input: SwipeInput) {
    return this.swipes.swipe(user.id, input.targetId, input.action);
  }

  /** DIS-50..55: paid only (`ENTITLEMENT_REQUIRED`); one level; never a swipe that made a match. */
  @MemberGuard()
  @Mutation(() => RewindOutput)
  rewind(@CurrentUser() user: MemberPrincipal) {
    return this.rewinds.rewind(user.id);
  }

  /** SUB-40: Platinum only (`ENTITLEMENT_REQUIRED`); likes sent in the last 7 days without a match yet. */
  @MemberGuard()
  @Query(() => SentLikesOutput)
  sentLikes(@CurrentUser() user: MemberPrincipal, @Args('input') input: SentLikesInput) {
    return this.sent.sentLikes(user.id, input.first, input.after);
  }

  /** DIS-32, DIS-41: likes and super likes left, reset times and whether rewind is available. */
  @MemberGuard()
  @Query(() => SwipeLimitsOutput)
  async swipeLimits(@CurrentUser() user: MemberPrincipal): Promise<SwipeLimitsOutput> {
    return { limits: await this.limits.swipeLimits(user.id) };
  }
}
