import { Field, Int, ObjectType } from '@nestjs/graphql';
import { LikePreview } from '@modules/matches/dtos/match.dto';
import { DeckCard } from './deck.dto';

/** DIS-125: today's Top Picks. Without `TOP_PICKS` only the first pick is a card; the rest are blurred tiles. */
@ObjectType()
export class TopPicksOutput {
  /** Full cards in rank order: every remaining pick with `TOP_PICKS`, else at most the first one. */
  @Field(() => [DeckCard]) cards: DeckCard[];
  /** Blurred tiles for the picks that are not cards (MAT-27 blur: no id, name or age). */
  @Field(() => [LikePreview]) locked: LikePreview[];
  /** Picks left in today's set. */
  @Field(() => Int) total: number;
  /** Holds `TOP_PICKS` (DIS-124). */
  @Field() unlocked: boolean;
  /** Next daily refresh. */
  @Field(() => Date) refreshesAt: Date;
  /** The viewer is paused: no picks (PRO-61). */
  @Field() paused: boolean;
}
