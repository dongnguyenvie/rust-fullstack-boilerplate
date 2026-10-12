import { Field, InputType, Int } from '@nestjs/graphql';
import { IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import { DECK_PAGE_DEFAULT, DECK_PAGE_MAX } from '../discovery.constants';

@InputType()
export class DiscoveryDeckInput {
  @Field(() => Int, { defaultValue: DECK_PAGE_DEFAULT })
  @IsInt()
  @Min(1)
  @Max(DECK_PAGE_MAX)
  first: number = DECK_PAGE_DEFAULT;

  /** The previous page's `pageInfo.endCursor`. */
  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  after?: string;
}
