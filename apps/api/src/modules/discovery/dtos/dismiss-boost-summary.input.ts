import { Field, ID, InputType } from '@nestjs/graphql';
import { IsUUID } from 'class-validator';

@InputType()
export class DismissBoostSummaryInput {
  /** The ended Boost whose summary was shown (`BoostStatus.summary.id`). */
  @Field(() => ID)
  @IsUUID()
  id: string;
}
