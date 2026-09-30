import { Field } from '@nestjs/graphql';
import { ObjectType } from '@nestjs/graphql';
import { ID } from '@nestjs/graphql';
import { SubscriptionStore } from '@repo/core';
import { StoreEnvironment } from '@repo/core';
import { StoreTransactionStatus } from '@repo/core';
import { StoreOfferType } from '@repo/core';
import { GraphQLJSON } from 'graphql-type-json';

@ObjectType()
export class StoreTransaction {
  @Field(() => ID, { nullable: false })
  id!: string;

  @Field(() => String, { nullable: false })
  userId!: string;

  @Field(() => SubscriptionStore, { nullable: false })
  store!: string;

  @Field(() => String, { nullable: false })
  productId!: string;

  @Field(() => String, { nullable: false })
  originalTransactionId!: string;

  /**
   * Latest transaction id of the subscription (changes on every renewal).
   */
  @Field(() => String, {
    description: 'Latest transaction id of the subscription (changes on every renewal).',
    nullable: false,
  })
  transactionId!: string;

  @Field(() => StoreEnvironment, { nullable: false })
  environment!: string;

  @Field(() => Date, { nullable: false })
  purchasedAt!: Date;

  @Field(() => Date, { nullable: false })
  expiresAt!: Date;

  @Field(() => Boolean, { defaultValue: true, nullable: false })
  autoRenew!: boolean;

  @Field(() => StoreTransactionStatus, { nullable: false })
  status!: string;

  @Field(() => Date, { nullable: true })
  revokedAt!: Date | null;

  /**
   * SUB-25: the transaction is in a free-trial introductory offer period.
   */
  @Field(() => Boolean, {
    defaultValue: false,
    description: 'SUB-25: the transaction is in a free-trial introductory offer period.',
    nullable: false,
  })
  isTrial!: boolean;

  @Field(() => StoreOfferType, { nullable: true })
  offerType!: string | null;

  @Field(() => GraphQLJSON, { nullable: false })
  payload!: any;

  @Field(() => Date, { nullable: false })
  createdAt!: Date;

  @Field(() => Date, { nullable: false })
  updatedAt!: Date;
}
