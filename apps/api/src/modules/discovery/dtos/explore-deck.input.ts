import { Field, InputType } from '@nestjs/graphql';
import { IsString, MaxLength } from 'class-validator';
import { DiscoveryDeckInput } from './discovery-deck.input';

@InputType()
export class ExploreDeckInput extends DiscoveryDeckInput {
  /** An `EXPLORE_THEMES` key. */
  @Field()
  @IsString()
  @MaxLength(64)
  theme: string;
}
