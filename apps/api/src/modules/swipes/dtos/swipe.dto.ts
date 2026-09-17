import { Field, ID, Int, ObjectType } from '@nestjs/graphql';
import { SwipeAction } from '@repo/core';

@ObjectType()
export class SwipeOutput {
  @Field(() => ID) id: string;
  @Field(() => ID) targetId: string;
  @Field(() => SwipeAction) action: SwipeAction;
  @Field(() => Date) createdAt: Date;
}

/** The match a swipe completed (MAT-1). The matches module resolves the "It's a match" payload (MAT-10) from `matchId`. */
@ObjectType()
export class SwipeMatch {
  @Field(() => ID) matchId: string;
  @Field(() => Date) createdAt: Date;
}

/** DIS-32, DIS-41, DIS-51: what the member has left, for the deck header and countdowns. */
@ObjectType()
export class SwipeLimits {
  /** 0–50 on the free plan; null = unlimited. */
  @Field(() => Int, { nullable: true }) likesRemaining: number | null;
  /** When the oldest like in the 12 h window frees up; null when none is used or unlimited. */
  @Field(() => Date, { nullable: true }) likesResetAt: Date | null;
  /** Left for the member's local day; null = unlimited. */
  @Field(() => Int, { nullable: true }) superLikesRemaining: number | null;
  /** Next local midnight in the member's time zone. */
  @Field(() => Date) superLikesResetAt: Date;
  /** The member has the REWIND entitlement and their last swipe can be undone (DIS-50..53). */
  @Field() canRewind: boolean;
}

@ObjectType()
export class SwipeResult {
  @Field(() => SwipeOutput) swipe: SwipeOutput;
  /** Null for a pass, or when the other member has not liked back. */
  @Field(() => SwipeMatch, { nullable: true }) match: SwipeMatch | null;
  @Field(() => SwipeLimits) limits: SwipeLimits;
}

@ObjectType()
export class RewindResult {
  /** The swipe that was undone; the client puts that card back on top of its deck (DIS-50). */
  @Field(() => SwipeOutput) swipe: SwipeOutput;
  @Field(() => SwipeLimits) limits: SwipeLimits;
}
