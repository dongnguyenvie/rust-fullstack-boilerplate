import { Field, Float, InputType, ObjectType } from '@nestjs/graphql';
import { ArrayMinSize, IsEnum, IsOptional, Validate } from 'class-validator';
import GraphQLJSON from 'graphql-type-json';
import { DevicePlatform } from '@repo/core';
import { CalendarDateScalar } from '@modules/@shared/scalars/time.scalars';
import { IsDateOnly } from '@modules/@shared/validators/is-date-only.validator';
import { AdminMetric, MetricAggregation } from '../admin-metrics.constants';

@InputType()
export class AdminMetricsInput {
  /** First business day, inclusive (ADM-40). */
  @Field(() => CalendarDateScalar)
  @Validate(IsDateOnly)
  from: string;

  /** Last business day, inclusive; not after today. */
  @Field(() => CalendarDateScalar)
  @Validate(IsDateOnly)
  to: string;

  @Field(() => [AdminMetric])
  @ArrayMinSize(1)
  @IsEnum(AdminMetric, { each: true })
  metrics: AdminMetric[];

  /** ADM-45: applies to DAU and sign-ups only. */
  @Field(() => DevicePlatform, { nullable: true })
  @IsOptional()
  @IsEnum(DevicePlatform)
  platform?: DevicePlatform;
}

@ObjectType()
export class AdminMetricPoint {
  @Field(() => CalendarDateScalar) date: string;
  @Field(() => Float) value: number;
}

@ObjectType()
export class AdminMetricSeries {
  /** `name:value` pairs joined by `|`; empty for the metric's total. */
  @Field() dimensionKey: string;
  /** The same pairs as an object, e.g. `{ "platform": "IOS" }`. */
  @Field(() => GraphQLJSON) dimensions: Record<string, string>;
  /** The series a KPI tile shows: the total, or the filtered platform's row (ADM-45). */
  @Field() primary: boolean;
  /** Period value by the metric's aggregation. */
  @Field(() => Float) value: number;
  @Field(() => Float) previousValue: number;
  /** Every day of the range, 0 where no aggregate exists. */
  @Field(() => [AdminMetricPoint]) points: AdminMetricPoint[];
}

@ObjectType()
export class AdminMetricResult {
  @Field(() => AdminMetric) metric: AdminMetric;
  @Field(() => MetricAggregation) aggregation: MetricAggregation;
  /** False when a platform filter was asked but this metric has no platform dimension. */
  @Field() platformApplied: boolean;
  @Field(() => [AdminMetricSeries]) series: AdminMetricSeries[];
}

@ObjectType()
export class AdminMetricsOutput {
  /** IANA zone of the business days (ADM-40). */
  @Field() timeZone: string;
  @Field(() => CalendarDateScalar) from: string;
  @Field(() => CalendarDateScalar) to: string;
  @Field(() => CalendarDateScalar) previousFrom: string;
  @Field(() => CalendarDateScalar) previousTo: string;
  @Field(() => [AdminMetricResult]) metrics: AdminMetricResult[];
}
