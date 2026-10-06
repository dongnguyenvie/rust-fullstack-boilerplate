import { ParseUUIDPipe } from '@nestjs/common';
import { Args, ID, Int, Mutation, Query, Resolver } from '@nestjs/graphql';
import { SwipeAction } from '@repo/core';
import { CurrentUser } from '@core/decorators/current-user.decorator';
import { MemberGuard } from '@core/guards/member-auth.guard';
import type { MemberPrincipal } from '@core/auth/principals';
import { RewindResult, SentLikesOutput, SwipeLimits, SwipeResult } from './dtos/swipe.dto';
import { SwipesService } from './swipes.service';

@Resolver(() => SwipeResult)
export class SwipesResolver {
  constructor(private readonly swipes: SwipesService) {}

  /** DIS-25..43: idempotent for the same action; another action on a swiped card is `ALREADY_SWIPED`. */
  @MemberGuard()
  @Mutation(() => SwipeResult)
  swipe(
    @CurrentUser() user: MemberPrincipal,
    @Args('targetId', { type: () => ID }, ParseUUIDPipe) targetId: string,
    @Args('action', { type: () => SwipeAction }) action: SwipeAction,
  ) {
    return this.swipes.swipe(user.id, targetId, action);
  }

  /** DIS-50..55: paid only (`ENTITLEMENT_REQUIRED`); one level; never a swipe that made a match. */
  @MemberGuard()
  @Mutation(() => RewindResult)
  rewind(@CurrentUser() user: MemberPrincipal) {
    return this.swipes.rewind(user.id);
  }

  /** SUB-40: Platinum only (`ENTITLEMENT_REQUIRED`); likes sent in the last 7 days without a match yet. */
  @MemberGuard()
  @Query(() => SentLikesOutput)
  sentLikes(
    @CurrentUser() user: MemberPrincipal,
    @Args('first', { type: () => Int, nullable: true }) first?: number,
    @Args('after', { nullable: true }) after?: string,
  ) {
    return this.swipes.sentLikes(user.id, first ?? undefined, after);
  }

  /** DIS-32, DIS-41: likes and super likes left, reset times and whether rewind is available. */
  @MemberGuard()
  @Query(() => SwipeLimits)
  swipeLimits(@CurrentUser() user: MemberPrincipal) {
    return this.swipes.swipeLimits(user.id);
  }
}
