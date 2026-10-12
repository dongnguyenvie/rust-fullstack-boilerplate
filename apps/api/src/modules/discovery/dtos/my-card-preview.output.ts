import { Field, ObjectType } from '@nestjs/graphql';
import { DeckCard } from './deck.dto';

@ObjectType()
export class MyCardPreviewOutput {
  @Field(() => DeckCard) card: DeckCard;
}
