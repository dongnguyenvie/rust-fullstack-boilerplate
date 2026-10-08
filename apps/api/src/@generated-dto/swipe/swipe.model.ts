import { Field } from '@nestjs/graphql';
import { ObjectType } from '@nestjs/graphql';
import { ID } from '@nestjs/graphql';
import { SwipeAction } from '@repo/core';
import { SuperLikeSource } from '@repo/core';

@ObjectType()
export class Swipe {
  @Field(() => ID, { nullable: false })
  id!: string;

  @Field(() => String, { nullable: false })
  swiperId!: string;

  @Field(() => String, { nullable: false })
  targetId!: string;

  @Field(() => SwipeAction, { nullable: false })
  action!: string;

  /**
   * SUB-39: sent while the swiper was Platinum.
   */
  @Field(() => Boolean, {
    defaultValue: false,
    description: 'SUB-39: sent while the swiper was Platinum.',
    nullable: false,
  })
  isPriority!: boolean;

  /**
   * SUB-45: where a super like came from; null for other actions.
   */
  @Field(() => SuperLikeSource, {
    description: 'SUB-45: where a super like came from; null for other actions.',
    nullable: true,
  })
  superLikeSource!: string | null;

  @Field(() => Date, { nullable: false })
  createdAt!: Date;
}
