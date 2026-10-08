import { Field } from '@nestjs/graphql';
import { ObjectType } from '@nestjs/graphql';
import { ID } from '@nestjs/graphql';
import { ConsumableKind } from '@repo/core';
import { BalanceReason } from '@repo/core';
import { Int } from '@nestjs/graphql';
import { SubscriptionStore } from '@repo/core';

@ObjectType()
export class BalanceLedgerEntry {
  @Field(() => ID, { nullable: false })
  id!: string;

  @Field(() => String, { nullable: false })
  userId!: string;

  @Field(() => ConsumableKind, { nullable: false })
  kind!: string;

  @Field(() => BalanceReason, { nullable: false })
  reason!: string;

  @Field(() => Int, { nullable: false })
  delta!: number;

  /**
   * Null for spends and restores.
   */
  @Field(() => SubscriptionStore, { description: 'Null for spends and restores.', nullable: true })
  store!: string | null;

  /**
   * Apple transactionId / Google purchase token; null for spends and restores.
   */
  @Field(() => String, {
    description: 'Apple transactionId / Google purchase token; null for spends and restores.',
    nullable: true,
  })
  transactionId!: string | null;

  @Field(() => String, { nullable: true })
  productId!: string | null;

  /**
   * What a spend or restore was for (swipe target id, Boost id).
   */
  @Field(() => String, {
    description: 'What a spend or restore was for (swipe target id, Boost id).',
    nullable: true,
  })
  ref!: string | null;

  @Field(() => Date, { nullable: false })
  createdAt!: Date;
}
