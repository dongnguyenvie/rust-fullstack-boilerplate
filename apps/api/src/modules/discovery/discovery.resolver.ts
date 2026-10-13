import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { CurrentUser } from '@core/decorators/current-user.decorator';
import { MemberGuard } from '@core/guards/member-auth.guard';
import type { MemberPrincipal } from '@core/auth/principals';
import { BoostService } from './services/boost.service';
import { ActivateBoostOutput } from './dtos/activate-boost.output';
import { DiscoveryDeckInput } from './dtos/discovery-deck.input';
import { DiscoveryDeckOutput } from './dtos/discovery-deck.output';
import { DismissBoostSummaryInput } from './dtos/dismiss-boost-summary.input';
import { DismissBoostSummaryOutput } from './dtos/dismiss-boost-summary.output';
import { ExploreDeckInput } from './dtos/explore-deck.input';
import { ExploreDeckOutput } from './dtos/explore-deck.output';
import { MyBoostOutput } from './dtos/my-boost.output';
import { MyCardPreviewOutput } from './dtos/my-card-preview.output';
import { TopPicksOutput } from './dtos/top-picks.output';
import { DiscoveryService } from './discovery.service';
import { TopPicksService } from './services/top-picks.service';

@Resolver(() => DiscoveryDeckOutput)
export class DiscoveryResolver {
  constructor(
    private readonly discovery: DiscoveryService,
    private readonly boosts: BoostService,
    private readonly topPicksService: TopPicksService,
  ) {}

  /** The next cards for the signed-in member (DIS-1..5). `after` is the previous page's `pageInfo.endCursor`. */
  @MemberGuard()
  @Query(() => DiscoveryDeckOutput)
  discoveryDeck(@CurrentUser() user: MemberPrincipal, @Args('input') input: DiscoveryDeckInput) {
    return this.discovery.deck(user.id, input.first, input.after);
  }

  /** DIS-131: an Explore deck, the normal deck with the theme's filter (`EXPLORE_THEMES` key). */
  @MemberGuard()
  @Query(() => ExploreDeckOutput)
  exploreDeck(@CurrentUser() user: MemberPrincipal, @Args('input') input: ExploreDeckInput) {
    return this.discovery.exploreDeck(user.id, input.theme, input.first, input.after);
  }

  /** DIS-125: today's Top Picks; the whole set with `TOP_PICKS`, else the first pick and blurred tiles. */
  @MemberGuard()
  @Query(() => TopPicksOutput)
  topPicks(@CurrentUser() user: MemberPrincipal) {
    return this.topPicksService.topPicks(user.id);
  }

  /** PRO-40: my own card as other members see it in their deck. */
  @MemberGuard()
  @Query(() => MyCardPreviewOutput)
  async myCardPreview(@CurrentUser() user: MemberPrincipal): Promise<MyCardPreviewOutput> {
    return { card: await this.discovery.myCardPreview(user.id) };
  }

  /** DIS-105: Boosts left this month, the running Boost and the summary still to show. */
  @MemberGuard()
  @Query(() => MyBoostOutput)
  async myBoost(@CurrentUser() user: MemberPrincipal): Promise<MyBoostOutput> {
    return { boost: await this.boosts.status(user.id) };
  }

  /** DIS-101: start a 30-minute Boost from this month's plan allowance. */
  @MemberGuard()
  @Mutation(() => ActivateBoostOutput)
  async activateBoost(@CurrentUser() user: MemberPrincipal): Promise<ActivateBoostOutput> {
    return { boost: await this.boosts.activate(user.id) };
  }

  /** DIS-105: the member has seen an ended Boost's summary. */
  @MemberGuard()
  @Mutation(() => DismissBoostSummaryOutput)
  async dismissBoostSummary(
    @CurrentUser() user: MemberPrincipal,
    @Args('input') input: DismissBoostSummaryInput,
  ): Promise<DismissBoostSummaryOutput> {
    return { boost: await this.boosts.dismissSummary(user.id, input.id) };
  }
}
