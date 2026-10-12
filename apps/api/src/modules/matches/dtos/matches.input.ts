import { Field, InputType, Int } from '@nestjs/graphql';
import { IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import { MATCHES_PAGE_MAX, MATCHES_PAGE_SIZE } from '../matches.constants';

@InputType()
export class MatchesInput {
  @Field(() => Int, { defaultValue: MATCHES_PAGE_SIZE })
  @IsInt()
  @Min(1)
  @Max(MATCHES_PAGE_MAX)
  first: number = MATCHES_PAGE_SIZE;

  /** The previous page's `pageInfo.endCursor`. */
  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  after?: string;
}
