import { Args, ID, Int, Mutation, Query, Resolver } from '@nestjs/graphql';
import { CurrentUser } from '@core/decorators/current-user.decorator';
import { MemberGuard } from '@core/guards/member-auth.guard';
import type { MemberPrincipal } from '@core/auth/principals';
import { BoostService } from './boost.service';
import { BoostStatus } from './dtos/boost.dto';
import { DeckCard, DiscoveryDeck } from './dtos/deck.dto';
import { TopPicks } from './dtos/top-picks.dto';
import { DiscoveryService } from './discovery.service';
import { TopPicksService } from './top-picks.service';
import { DECK_PAGE_DEFAULT } from './discovery.constants';

@Resolver(() => DiscoveryDeck)
export class DiscoveryResolver {
  constructor(
    private readonly discovery: DiscoveryService,
    private readonly boosts: BoostService,
    private readonly topPicksService: TopPicksService,
  ) {}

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

  /** DIS-131: an Explore deck, the normal deck with the theme's filter (`EXPLORE_THEMES` key). */
  @MemberGuard()
  @Query(() => DiscoveryDeck)
  exploreDeck(
    @CurrentUser() user: MemberPrincipal,
    @Args('theme') theme: string,
    @Args('first', { type: () => Int, defaultValue: DECK_PAGE_DEFAULT }) first: number,
    @Args('after', { type: () => String, nullable: true }) after?: string,
  ) {
    return this.discovery.exploreDeck(user.id, theme, first, after);
  }

  /** DIS-125: today's Top Picks; the whole set with `TOP_PICKS`, else the first pick and blurred tiles. */
  @MemberGuard()
  @Query(() => TopPicks)
  topPicks(@CurrentUser() user: MemberPrincipal) {
    return this.topPicksService.topPicks(user.id);
  }

  /** PRO-40: my own card as other members see it in their deck. */
  @MemberGuard()
  @Query(() => DeckCard)
  myCardPreview(@CurrentUser() user: MemberPrincipal) {
    return this.discovery.myCardPreview(user.id);
  }

  /** DIS-105: Boosts left this month, the running Boost and the summary still to show. */
  @MemberGuard()
  @Query(() => BoostStatus)
  myBoost(@CurrentUser() user: MemberPrincipal) {
    return this.boosts.status(user.id);
  }

  /** DIS-101: start a 30-minute Boost from this month's plan allowance. */
  @MemberGuard()
  @Mutation(() => BoostStatus)
  activateBoost(@CurrentUser() user: MemberPrincipal) {
    return this.boosts.activate(user.id);
  }

  /** DIS-105: the member has seen an ended Boost's summary. */
  @MemberGuard()
  @Mutation(() => BoostStatus)
  dismissBoostSummary(@CurrentUser() user: MemberPrincipal, @Args('id', { type: () => ID }) id: string) {
    return this.boosts.dismissSummary(user.id, id);
  }
}
