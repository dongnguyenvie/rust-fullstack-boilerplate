import { Field, ObjectType } from '@nestjs/graphql';
import { PageInfo } from '@modules/@shared/dtos/cursor-output.factory';
import { SentLike } from './swipe.dto';

@ObjectType()
export class SentLikesOutput {
  @Field(() => [SentLike]) data: SentLike[];
  @Field(() => PageInfo) pageInfo: PageInfo;
}
