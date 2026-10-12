import { ObjectType } from '@nestjs/graphql';
import { DeckPage } from './deck.dto';

@ObjectType()
export class ExploreDeckOutput extends DeckPage {}
