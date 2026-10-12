import { Field, InputType, Int } from '@nestjs/graphql';
import { IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import { LIKES_YOU_PAGE_MAX, LIKES_YOU_PAGE_SIZE } from '../matches.constants';

@InputType()
export class LikesYouInput {
  @Field(() => Int, { defaultValue: LIKES_YOU_PAGE_SIZE })
  @IsInt()
  @Min(1)
  @Max(LIKES_YOU_PAGE_MAX)
  first: number = LIKES_YOU_PAGE_SIZE;

  /** The previous page's `pageInfo.endCursor`. */
  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  after?: string;
}
