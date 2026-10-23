import { Args, Mutation, Query, Resolver, Subscription } from '@nestjs/graphql';
import { CurrentUser } from '@core/decorators/current-user.decorator';
import { forRecipient, PubSubService } from '@core/graphql/pubsub.service';
import { MemberGuard } from '@core/guards/member-auth.guard';
import type { MemberPrincipal } from '@core/auth/principals';
import { MatchModel } from './dtos/match.dto';
import { ExtendMatchInput } from './dtos/extend-match.input';
import { ExtendMatchOutput } from './dtos/extend-match.output';
import { LikesYouInput } from './dtos/likes-you.input';
import { LikesYouOutput } from './dtos/likes-you.output';
import { MarkMatchSeenInput } from './dtos/mark-match-seen.input';
import { MarkMatchSeenOutput } from './dtos/mark-match-seen.output';
import { MatchCreatedOutput } from './dtos/match-created.output';
import { MatchInput } from './dtos/match.input';
import { MatchOutput } from './dtos/match.output';
import { MatchRemovedOutput } from './dtos/match-removed.output';
import { MatchesInput } from './dtos/matches.input';
import { MatchesOutput } from './dtos/matches.output';
import { UnmatchInput } from './dtos/unmatch.input';
import { UnmatchOutput } from './dtos/unmatch.output';
import { UnseenMatchesOutput } from './dtos/unseen-matches.output';
import { MATCH_TOPICS } from './matches.events';
import { MatchesService } from './matches.service';
import { LikesYouService } from './services/likes-you.service';
import { MatchExpiryService } from './services/match-expiry.service';
import { MatchReaderService } from './services/match-reader.service';

@Resolver()
export class MatchesResolver {
  constructor(
    private readonly matches: MatchesService,
    private readonly reader: MatchReaderService,
    private readonly likes: LikesYouService,
    private readonly expiry: MatchExpiryService,
    private readonly pubsub: PubSubService,
  ) {}

  /** MAT-20..24: active matches, newest first. `after` is the previous page's `pageInfo.endCursor`. */
  @MemberGuard()
  @Query(() => MatchesOutput, { name: 'matches' })
  listMatches(@CurrentUser() user: MemberPrincipal, @Args('input') input: MatchesInput) {
    return this.reader.list(user.id, input.first, input.after);
  }

  /** MAT-12: matches the viewer has not seen, newest first, for the replay on app open. */
  @MemberGuard()
  @Query(() => UnseenMatchesOutput)
  async unseenMatches(@CurrentUser() user: MemberPrincipal): Promise<UnseenMatchesOutput> {
    return { matches: await this.reader.unseen(user.id) };
  }

  /** MAT-10 / MAT-13: the "It's a match" screen for one match. */
  @MemberGuard()
  @Query(() => MatchOutput)
  async match(@CurrentUser() user: MemberPrincipal, @Args('input') input: MatchInput): Promise<MatchOutput> {
    return { match: await this.reader.matchOutput(user.id, input.id) };
  }

  /** MAT-25..28: count and blurred tiles, or full profiles with the `LIKES_YOU` entitlement. */
  @MemberGuard()
  @Query(() => LikesYouOutput)
  likesYou(@CurrentUser() user: MemberPrincipal, @Args('input') input: LikesYouInput) {
    return this.likes.likesYou(user.id, input.first, input.after);
  }

  /** MAT-12: the viewer saw the match screen or the list row; idempotent. */
  @MemberGuard()
  @Mutation(() => MarkMatchSeenOutput)
  async markMatchSeen(
    @CurrentUser() user: MemberPrincipal,
    @Args('input') input: MarkMatchSeenInput,
  ): Promise<MarkMatchSeenOutput> {
    return { ok: await this.reader.markSeen(user.id, input.matchId) };
  }

  /** MAT-30: silent unmatch; `ok` once the match is ended. */
  @MemberGuard()
  @Mutation(() => UnmatchOutput)
  async unmatch(
    @CurrentUser() user: MemberPrincipal,
    @Args('input') input: UnmatchInput,
  ): Promise<UnmatchOutput> {
    return { ok: await this.matches.unmatch(user.id, input.matchId) };
  }

  /** MAT-64: +24 h on a match without messages, once per match. */
  @MemberGuard()
  @Mutation(() => ExtendMatchOutput)
  async extendMatch(
    @CurrentUser() user: MemberPrincipal,
    @Args('input') input: ExtendMatchInput,
  ): Promise<ExtendMatchOutput> {
    return { match: await this.expiry.extend(user.id, input.matchId) };
  }

  /** The member who liked first sees "It's a match" in an open app. */
  @MemberGuard()
  @Subscription(() => MatchCreatedOutput, {
    filter: forRecipient(),
    resolve: (payload: { match: MatchModel }): MatchCreatedOutput => ({ match: payload.match }),
  })
  matchCreated() {
    return this.pubsub.asyncIterator(MATCH_TOPICS.created);
  }

  /** A match ended; no reason and no actor (MAT-31). */
  @MemberGuard()
  @Subscription(() => MatchRemovedOutput, {
    filter: forRecipient(),
    resolve: (payload: { matchId: string }): MatchRemovedOutput => ({ matchId: payload.matchId }),
  })
  matchRemoved() {
    return this.pubsub.asyncIterator(MATCH_TOPICS.removed);
  }
}
