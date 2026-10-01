import { Field, ID, Int, ObjectType } from '@nestjs/graphql';

/** One spent Boost and how it went (DIS-104, DIS-105). */
@ObjectType()
export class BoostRun {
  @Field(() => ID) id: string;
  @Field(() => Date) startsAt: Date;
  @Field(() => Date) endsAt: Date;
  /** About the number of people whose deck showed the owner while it ran. */
  @Field(() => Int) views: number;
  /** Likes and super likes received while it ran (still stored). */
  @Field(() => Int) likes: number;
}

/** DIS-105: the member's Boost allowance, the running Boost and the summary still to show. */
@ObjectType()
export class BoostStatus {
  @Field(() => Int) remaining: number;
  /** SUB-44: purchased Boosts left; spent after the monthly allowance. */
  @Field(() => Int) balance: number;
  @Field(() => Int) monthlyAllowance: number;
  /** Next local 1st of the month; null when the plan includes no Boosts. */
  @Field(() => Date, { nullable: true }) resetsAt: Date | null;
  @Field(() => BoostRun, { nullable: true }) active: BoostRun | null;
  /** Latest ended Boost whose summary was not dismissed. */
  @Field(() => BoostRun, { nullable: true }) summary: BoostRun | null;
}
