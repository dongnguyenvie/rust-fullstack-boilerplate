import { Field } from '@nestjs/graphql';
import { ObjectType } from '@nestjs/graphql';
import { ID } from '@nestjs/graphql';
import { AdminMetric } from '@modules/admin/admin-metrics.constants';
import { GraphQLJSON } from 'graphql-type-json';
import { Float } from '@nestjs/graphql';

@ObjectType()
export class DailyMetric {
  @Field(() => ID, { nullable: false })
  id!: string;

  /**
   * Business day, stored at 00:00 UTC like every calendar date.
   */
  @Field(() => Date, {
    description: 'Business day, stored at 00:00 UTC like every calendar date.',
    nullable: false,
  })
  date!: Date;

  /**
   * AdminMetric value, e.g. `DAU`, `REVENUE`.
   */
  @Field(() => AdminMetric, { description: 'AdminMetric value, e.g. `DAU`, `REVENUE`.', nullable: false })
  metric!: string;

  /**
   * Canonical `name:value` pairs joined by `|` in name order (`currency:VND|store:APP_STORE`);
   * empty for the metric's total.
   */
  @Field(() => String, {
    defaultValue: '',
    description:
      "Canonical `name:value` pairs joined by `|` in name order (`currency:VND|store:APP_STORE`);\nempty for the metric's total.",
    nullable: false,
  })
  dimensionKey!: string;

  /**
   * The same pairs as an object, for reading.
   */
  @Field(() => GraphQLJSON, {
    defaultValue: '{}',
    description: 'The same pairs as an object, for reading.',
    nullable: false,
  })
  dimensions!: any;

  /**
   * Counts, or an amount in the currency's major unit for `REVENUE`.
   */
  @Field(() => Float, {
    description: "Counts, or an amount in the currency's major unit for `REVENUE`.",
    nullable: false,
  })
  value!: number;

  @Field(() => Date, { nullable: false })
  computedAt!: Date;

  @Field(() => Date, { nullable: false })
  createdAt!: Date;
}
