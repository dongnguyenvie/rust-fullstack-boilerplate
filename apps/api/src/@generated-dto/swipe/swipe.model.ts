import { Field } from '@nestjs/graphql';
import { ObjectType } from '@nestjs/graphql';
import { ID } from '@nestjs/graphql';
import { SwipeAction } from '@repo/core';

@ObjectType()
export class Swipe {

    @Field(() => ID, {nullable:false})
    id!: string;

    @Field(() => String, {nullable:false})
    swiperId!: string;

    @Field(() => String, {nullable:false})
    targetId!: string;

    @Field(() => SwipeAction, {nullable:false})
    action!: string;

    @Field(() => Date, {nullable:false})
    createdAt!: Date;
}
