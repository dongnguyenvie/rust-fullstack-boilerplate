import { Field } from '@nestjs/graphql';
import { ObjectType } from '@nestjs/graphql';
import { ID } from '@nestjs/graphql';
import { SwipeAction } from '@repo/core';

@ObjectType()
export class SwipeRewind {
  @Field(() => ID, { nullable: false })
  id!: string;

  @Field(() => String, { nullable: false })
  swipeId!: string;

  @Field(() => String, { nullable: false })
  swiperId!: string;

  @Field(() => String, { nullable: false })
  targetId!: string;

  @Field(() => SwipeAction, { nullable: false })
  action!: string;

  @Field(() => Date, { nullable: false })
  swipedAt!: Date;

  @Field(() => Date, { nullable: false })
  undoneAt!: Date;

  @Field(() => Date, { nullable: false })
  createdAt!: Date;
}
