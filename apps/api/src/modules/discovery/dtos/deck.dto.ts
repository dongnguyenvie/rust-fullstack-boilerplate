import { Field, ObjectType } from '@nestjs/graphql';
import { PageInfo } from '@modules/@shared/dtos/cursor-output.factory';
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

/** The fields `discoveryDeck` and `exploreDeck` share (DIS-1..5, DIS-131); not a schema type of its own. */
@ObjectType({ isAbstract: true })
export class DeckPage {
  @Field(() => [DeckCard]) cards: DeckCard[];
  /** `endCursor` goes back as `after`; `hasNextPage` is false once the deck is exhausted. */
  @Field(() => PageInfo) pageInfo: PageInfo;
  @Field(() => DeckWidened, { nullable: true }) widened: DeckWidened | null;
  /** Nothing more to show, even after widening (DIS-23). */
  @Field() exhausted: boolean;
  /** The viewer is paused: empty deck, no swiping (PRO-61). */
  @Field() paused: boolean;
}
