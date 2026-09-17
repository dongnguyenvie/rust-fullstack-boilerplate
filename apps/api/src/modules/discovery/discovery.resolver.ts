import { Args, Int, Query, Resolver } from '@nestjs/graphql';
import { CurrentUser } from '@core/decorators/current-user.decorator';
import { MemberGuard, type MemberPrincipal } from '@modules/auth/guards/member-auth.guard';
import { DeckCard, DiscoveryDeck } from './dtos/deck.dto';
import { DiscoveryService } from './discovery.service';
import { DECK_PAGE_DEFAULT } from './discovery.constants';

@Resolver(() => DiscoveryDeck)
export class DiscoveryResolver {
  constructor(private readonly discovery: DiscoveryService) {}

  /** The next cards for the signed-in member (DIS-1..5). `after` is the previous page's `nextCursor`. */
  @MemberGuard()
  @Query(() => DiscoveryDeck)
  discoveryDeck(
    @CurrentUser() user: MemberPrincipal,
    @Args('first', { type: () => Int, defaultValue: DECK_PAGE_DEFAULT }) first: number,
    @Args('after', { type: () => String, nullable: true }) after?: string,
  ) {
    return this.discovery.deck(user.id, first, after);
  }

  /** PRO-40: my own card as other members see it in their deck. */
  @MemberGuard()
  @Query(() => DeckCard)
  myCardPreview(@CurrentUser() user: MemberPrincipal) {
    return this.discovery.myCardPreview(user.id);
  }
}
