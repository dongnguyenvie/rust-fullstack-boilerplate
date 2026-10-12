import { Field, ObjectType } from '@nestjs/graphql';
import { MatchModel } from './match.dto';

@ObjectType()
export class MatchCreatedOutput {
  @Field(() => MatchModel) match: MatchModel;
}
