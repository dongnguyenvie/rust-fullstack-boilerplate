import { Field } from '@nestjs/graphql';
import { ObjectType } from '@nestjs/graphql';
import { ID } from '@nestjs/graphql';
import { ReferralStatus } from '@repo/core';

@ObjectType()
export class Referral {
  @Field(() => ID, { nullable: false })
  id!: string;

  @Field(() => String, { nullable: false })
  inviterId!: string;

  @Field(() => String, { nullable: false })
  inviteeId!: string;

  @Field(() => ReferralStatus, { nullable: false })
  status!: string;

  @Field(() => String, { nullable: true })
  rejectReason!: string | null;

  @Field(() => Date, { nullable: false })
  createdAt!: Date;

  /**
   * Set when the reward was granted or the referral was settled.
   */
  @Field(() => Date, {
    description: 'Set when the reward was granted or the referral was settled.',
    nullable: true,
  })
  settledAt!: Date | null;
}
