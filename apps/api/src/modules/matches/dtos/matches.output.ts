import { Field, ObjectType } from '@nestjs/graphql';
import { PageInfo } from '@modules/@shared/dtos/cursor-output.factory';
import { MatchModel } from './match.dto';

@ObjectType()
export class MatchesOutput {
  @Field(() => [MatchModel]) data: MatchModel[];
  @Field(() => PageInfo) pageInfo: PageInfo;
}
