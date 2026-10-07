import { Args, ID, Int, Mutation, Query, Resolver, Subscription } from '@nestjs/graphql';
import { CurrentUser } from '@core/decorators/current-user.decorator';
import { forRecipient, PubSubService } from '@core/graphql/pubsub.service';
import { MemberGuard } from '@core/guards/member-auth.guard';
import type { MemberPrincipal } from '@core/auth/principals';
import { LikesYouOutput, MatchModel, MatchPage, MatchRemoved } from './dtos/match.dto';
import { LIKES_YOU_PAGE_SIZE, MATCHES_PAGE_SIZE } from './matches.constants';
import { MATCH_TOPICS } from './matches.events';
import { MatchesService } from './matches.service';
import { MatchExpiryService } from './match-expiry.service';

@Resolver()
export class MatchesResolver {
  constructor(
    private readonly matches: MatchesService,
    private readonly expiry: MatchExpiryService,
    private readonly pubsub: PubSubService,
  ) {}

  /** MAT-20..24: active matches, newest first. `after` is the previous page's `nextCursor`. */
  @MemberGuard()
  @Query(() => MatchPage, { name: 'matches' })
  listMatches(
    @CurrentUser() user: MemberPrincipal,
    @Args('first', { type: () => Int, defaultValue: MATCHES_PAGE_SIZE }) first: number,
    @Args('after', { type: () => String, nullable: true }) after?: string,
  ) {
    return this.matches.list(user.id, first, after);
  }

  /** MAT-12: matches the viewer has not seen, newest first, for the replay on app open. */
  @MemberGuard()
  @Query(() => [MatchModel])
  unseenMatches(@CurrentUser() user: MemberPrincipal) {
    return this.matches.unseen(user.id);
  }

  /** MAT-10 / MAT-13: the "It's a match" screen for one match. */
  @MemberGuard()
  @Query(() => MatchModel)
  match(@CurrentUser() user: MemberPrincipal, @Args('id', { type: () => ID }) id: string) {
    return this.matches.matchOutput(user.id, id);
  }

  /** MAT-25..28: count and blurred tiles, or full profiles with the `LIKES_YOU` entitlement. */
  @MemberGuard()
  @Query(() => LikesYouOutput)
  likesYou(
    @CurrentUser() user: MemberPrincipal,
    @Args('first', { type: () => Int, defaultValue: LIKES_YOU_PAGE_SIZE }) first: number,
    @Args('after', { type: () => String, nullable: true }) after?: string,
  ) {
    return this.matches.likesYou(user.id, first, after);
  }

  /** MAT-12: the viewer saw the match screen or the list row; idempotent. */
  @MemberGuard()
  @Mutation(() => Boolean)
  markMatchSeen(@CurrentUser() user: MemberPrincipal, @Args('matchId', { type: () => ID }) matchId: string) {
    return this.matches.markSeen(user.id, matchId);
  }

  /** MAT-30: silent unmatch; returns true once the match is ended. */
  @MemberGuard()
  @Mutation(() => Boolean)
  unmatch(@CurrentUser() user: MemberPrincipal, @Args('matchId', { type: () => ID }) matchId: string) {
    return this.matches.unmatch(user.id, matchId);
  }

  /** MAT-64: +24 h on a match without messages, once per match. */
  @MemberGuard()
  @Mutation(() => MatchModel)
  extendMatch(@CurrentUser() user: MemberPrincipal, @Args('matchId', { type: () => ID }) matchId: string) {
    return this.expiry.extend(user.id, matchId);
  }

  /** The member who liked first sees "It's a match" in an open app. */
  @MemberGuard()
  @Subscription(() => MatchModel, {
    filter: forRecipient(),
    resolve: (payload: { match: MatchModel }) => payload.match,
  })
  matchCreated() {
    return this.pubsub.asyncIterator(MATCH_TOPICS.created);
  }

  /** A match ended; no reason and no actor (MAT-31). */
  @MemberGuard()
  @Subscription(() => MatchRemoved, {
    filter: forRecipient(),
    resolve: (payload: { matchId: string }) => ({ matchId: payload.matchId }),
  })
  matchRemoved() {
    return this.pubsub.asyncIterator(MATCH_TOPICS.removed);
  }
}
