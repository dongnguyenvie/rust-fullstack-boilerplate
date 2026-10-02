import { ID } from '@nestjs/graphql';
import { Parent, ResolveField, Resolver } from '@nestjs/graphql';
import { CurrentUser } from '@core/decorators/current-user.decorator';
import type { MemberPrincipal } from '@modules/auth/guards/member-auth.guard';
import { PublicProfile } from '@modules/profiles/dtos/profile.dto';
import { ProfilesService } from '@modules/profiles';
import { SwipeMatch } from '@modules/swipes/dtos/swipe.dto';
import type { MatchRef } from './matches-swipe.matcher';

/**
 * Completes `SwipeResult.match` to the "It's a match" payload (MAT-10):
 * `{ id, other, createdAt, isSuperLike }`. `matchId` stays for existing callers.
 */
@Resolver(() => SwipeMatch)
export class SwipeMatchResolver {
  constructor(private readonly profiles: ProfilesService) {}

  @ResolveField(() => ID)
  id(@Parent() match: SwipeMatch): string {
    return match.matchId;
  }

  @ResolveField(() => Boolean)
  isSuperLike(@Parent() match: SwipeMatch): boolean {
    return (match as MatchRef).isSuperLike === true;
  }

  /** MAT-60: null once a message was sent or for an ended match. */
  @ResolveField(() => Date, { nullable: true })
  expiresAt(@Parent() match: SwipeMatch): Date | null {
    return (match as MatchRef).expiresAt ?? null;
  }

  /** MAT-64, same rule as `Match.canExtend`. */
  @ResolveField(() => Boolean)
  canExtend(@Parent() match: SwipeMatch): boolean {
    return (match as MatchRef).canExtend === true;
  }

  @ResolveField(() => PublicProfile)
  other(@CurrentUser() user: MemberPrincipal, @Parent() match: SwipeMatch): Promise<PublicProfile> {
    return this.profiles.publicProfile(user.id, (match as MatchRef).otherUserId);
  }
}
