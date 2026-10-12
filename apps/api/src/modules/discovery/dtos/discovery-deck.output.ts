import { ObjectType } from '@nestjs/graphql';
import { DeckPage } from './deck.dto';

@ObjectType()
export class DiscoveryDeckOutput extends DeckPage {}
