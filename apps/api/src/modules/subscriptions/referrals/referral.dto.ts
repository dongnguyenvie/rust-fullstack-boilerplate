import { Field, Int, ObjectType } from '@nestjs/graphql';

/** SUB-31: the member's code, link and how far the rewards are. */
@ObjectType()
export class MyInvite {
  @Field() code: string;
  @Field() link: string;
  @Field(() => Int) rewardDays: number;
  @Field(() => Int) maxRewards: number;
  /** Rewards earned so far (REWARDED referrals). */
  @Field(() => Int) rewardedCount: number;
  /** Invitees who have not reached the 7 active days yet. */
  @Field(() => Int) pendingCount: number;
  /** SUB-32: this member can still enter someone else's code. */
  @Field() canApplyCode: boolean;
  /** This member was invited by someone. */
  @Field() invited: boolean;
}
