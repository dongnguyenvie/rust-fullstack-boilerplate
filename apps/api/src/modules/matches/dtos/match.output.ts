import { Field, ObjectType } from '@nestjs/graphql';
import { MatchModel } from './match.dto';

@ObjectType()
export class MatchOutput {
  @Field(() => MatchModel) match: MatchModel;
}
