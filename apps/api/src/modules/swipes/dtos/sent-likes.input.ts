import { Field, InputType, Int } from '@nestjs/graphql';
import { IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import { SENT_LIKES_PAGE_MAX, SENT_LIKES_PAGE_SIZE } from '../swipes.constants';

@InputType()
export class SentLikesInput {
  @Field(() => Int, { defaultValue: SENT_LIKES_PAGE_SIZE })
  @IsInt()
  @Min(1)
  @Max(SENT_LIKES_PAGE_MAX)
  first: number = SENT_LIKES_PAGE_SIZE;

  /** The previous page's `pageInfo.endCursor`. */
  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  after?: string;
}
