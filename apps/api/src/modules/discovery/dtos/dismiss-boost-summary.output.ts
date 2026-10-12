import { Field, ObjectType } from '@nestjs/graphql';
import { BoostStatus } from './boost.dto';

@ObjectType()
export class DismissBoostSummaryOutput {
  @Field(() => BoostStatus) boost: BoostStatus;
}
