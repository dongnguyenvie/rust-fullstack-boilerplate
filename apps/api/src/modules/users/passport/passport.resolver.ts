import { Args, Int, Mutation, Query, Resolver } from '@nestjs/graphql';
import { CurrentUser } from '@core/decorators/current-user.decorator';
import { MemberGuard } from '@core/guards/member-auth.guard';
import type { MemberPrincipal } from '@core/auth/principals';
import { PassportStatus, Place, PLACE_SEARCH_DEFAULT, SetPassportLocationInput } from './dtos/passport.dto';
import { PassportService } from './passport.service';

@Resolver(() => PassportStatus)
export class PassportResolver {
  constructor(private readonly passport: PassportService) {}

  /** DIS-110: catalog cities matching free text, accents ignored. */
  @MemberGuard()
  @Query(() => [Place])
  searchPlaces(
    @CurrentUser() user: MemberPrincipal,
    @Args('query') query: string,
    @Args('first', { type: () => Int, defaultValue: PLACE_SEARCH_DEFAULT }) first: number,
  ) {
    return this.passport.searchPlaces(user.id, query, first);
  }

  /** DIS-112: the passport in use, recent places and whether the plan allows it. */
  @MemberGuard()
  @Query(() => PassportStatus)
  myPassport(@CurrentUser() user: MemberPrincipal) {
    return this.passport.status(user.id);
  }

  /** DIS-111: swipe from a catalog city (`PASSPORT`). */
  @MemberGuard()
  @Mutation(() => PassportStatus)
  setPassportLocation(@CurrentUser() user: MemberPrincipal, @Args('input') input: SetPassportLocationInput) {
    return this.passport.set(user.id, input);
  }

  /** DIS-111: back to the real location. */
  @MemberGuard()
  @Mutation(() => PassportStatus)
  clearPassport(@CurrentUser() user: MemberPrincipal) {
    return this.passport.clear(user.id);
  }
}
