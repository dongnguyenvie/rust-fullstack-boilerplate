import { Field } from '@nestjs/graphql';
import { ObjectType } from '@nestjs/graphql';
import { ID } from '@nestjs/graphql';
import { BoostSource } from '@repo/core';
import { Int } from '@nestjs/graphql';

@ObjectType()
export class Boost {
  @Field(() => ID, { nullable: false })
  id!: string;

  @Field(() => String, { nullable: false })
  userId!: string;

  @Field(() => BoostSource, { nullable: false })
  source!: string;

  /**
   * Local calendar month (YYYY-MM) the Boost was spent in; counts against that month's allowance.
   */
  @Field(() => String, {
    description:
      "Local calendar month (YYYY-MM) the Boost was spent in; counts against that month's allowance.",
    nullable: false,
  })
  period!: string;

  @Field(() => Date, { nullable: false })
  startsAt!: Date;

  @Field(() => Date, { nullable: false })
  endsAt!: Date;

  /**
   * Deck pages that served the owner while the Boost ran (DIS-104).
   */
  @Field(() => Int, {
    defaultValue: 0,
    description: 'Deck pages that served the owner while the Boost ran (DIS-104).',
    nullable: false,
  })
  views!: number;

  @Field(() => Date, { nullable: true })
  summarySeenAt!: Date | null;

  @Field(() => Date, { nullable: false })
  createdAt!: Date;
}
