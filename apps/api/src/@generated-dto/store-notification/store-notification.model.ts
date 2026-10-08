import { Field } from '@nestjs/graphql';
import { ObjectType } from '@nestjs/graphql';
import { ID } from '@nestjs/graphql';
import { SubscriptionStore } from '@repo/core';
import { GraphQLJSON } from 'graphql-type-json';

@ObjectType()
export class StoreNotification {
  @Field(() => ID, { nullable: false })
  id!: string;

  @Field(() => SubscriptionStore, { nullable: false })
  store!: string;

  @Field(() => String, { nullable: false })
  notificationId!: string;

  @Field(() => String, { nullable: false })
  type!: string;

  @Field(() => String, { nullable: true })
  subtype!: string | null;

  @Field(() => GraphQLJSON, { nullable: false })
  payload!: any;

  @Field(() => Date, { nullable: false })
  receivedAt!: Date;

  /**
   * Null while handling (or after a failure, so the store's retry runs again).
   */
  @Field(() => Date, {
    description: "Null while handling (or after a failure, so the store's retry runs again).",
    nullable: true,
  })
  processedAt!: Date | null;

  @Field(() => Date, { nullable: false })
  createdAt!: Date;
}
