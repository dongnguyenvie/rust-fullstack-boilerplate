import { Field, ObjectType } from '@nestjs/graphql';
import { PublicProfile } from '../../profiles/dtos/profile.dto';

/** A deck card (DIS-13): the public profile plus whether this member super liked the viewer (DIS-42). */
@ObjectType()
export class DeckCard extends PublicProfile {
  @Field() superLikedYou: boolean;
}

/** Which of the viewer's own filters were stretched to fill this page (never saved, DIS-21). */
@ObjectType()
export class DeckWidened {
  @Field() distance: boolean;
  @Field() age: boolean;
}

@ObjectType()
export class DiscoveryDeck {
  @Field(() => [DeckCard]) cards: DeckCard[];
  /** Pass back as `after` for the next page; null once the deck is exhausted. */
  @Field(() => String, { nullable: true }) nextCursor: string | null;
  @Field(() => DeckWidened, { nullable: true }) widened: DeckWidened | null;
  /** Nothing more to show, even after widening (DIS-23). */
  @Field() exhausted: boolean;
  /** The viewer is paused: empty deck, no swiping (PRO-61). */
  @Field() paused: boolean;
}
