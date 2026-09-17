import { Field, ObjectType } from '@nestjs/graphql';
import { PublicProfile } from '../../profiles/dtos/profile.dto';

/** Which of the viewer's own filters were stretched to fill this page (never saved, DIS-21). */
@ObjectType()
export class DeckWidened {
  @Field() distance: boolean;
  @Field() age: boolean;
}

@ObjectType()
export class DiscoveryDeck {
  @Field(() => [PublicProfile]) cards: PublicProfile[];
  /** Pass back as `after` for the next page; null once the deck is exhausted. */
  @Field(() => String, { nullable: true }) nextCursor: string | null;
  @Field(() => DeckWidened, { nullable: true }) widened: DeckWidened | null;
  /** Nothing more to show, even after widening (DIS-23). */
  @Field() exhausted: boolean;
  /** The viewer is paused: empty deck, no swiping (PRO-61). */
  @Field() paused: boolean;
}
