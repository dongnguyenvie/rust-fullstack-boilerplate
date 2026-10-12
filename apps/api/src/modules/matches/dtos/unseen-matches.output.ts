import { Field, ObjectType } from '@nestjs/graphql';
import { MatchModel } from './match.dto';

@ObjectType()
export class UnseenMatchesOutput {
  @Field(() => [MatchModel]) matches: MatchModel[];
}
