import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { CurrentUser } from '@core/decorators/current-user.decorator';
import { MemberGuard } from '@core/guards/member-auth.guard';
import type { MemberPrincipal } from '@core/auth/principals';
import { ClearPassportOutput } from './dtos/clear-passport.output';
import { MyPassportOutput } from './dtos/my-passport.output';
import { SearchPlacesInput } from './dtos/search-places.input';
import { SearchPlacesOutput } from './dtos/search-places.output';
import { SetPassportLocationInput } from './dtos/set-passport-location.input';
import { SetPassportLocationOutput } from './dtos/set-passport-location.output';
import { PassportService } from './passport.service';

@Resolver()
export class PassportResolver {
  constructor(private readonly passport: PassportService) {}

  /** DIS-110: catalog cities matching free text, accents ignored. */
  @MemberGuard()
  @Query(() => SearchPlacesOutput)
  async searchPlaces(
    @CurrentUser() user: MemberPrincipal,
    @Args('input') input: SearchPlacesInput,
  ): Promise<SearchPlacesOutput> {
    return { places: await this.passport.searchPlaces(user.id, input.query, input.first) };
  }

  /** DIS-112: the passport in use, recent places and whether the plan allows it. */
  @MemberGuard()
  @Query(() => MyPassportOutput)
  async myPassport(@CurrentUser() user: MemberPrincipal): Promise<MyPassportOutput> {
    return { passport: await this.passport.status(user.id) };
  }

  /** DIS-111: swipe from a catalog city (`PASSPORT`). */
  @MemberGuard()
  @Mutation(() => SetPassportLocationOutput)
  async setPassportLocation(
    @CurrentUser() user: MemberPrincipal,
    @Args('input') input: SetPassportLocationInput,
  ): Promise<SetPassportLocationOutput> {
    return { passport: await this.passport.set(user.id, input) };
  }

  /** DIS-111: back to the real location. */
  @MemberGuard()
  @Mutation(() => ClearPassportOutput)
  async clearPassport(@CurrentUser() user: MemberPrincipal): Promise<ClearPassportOutput> {
    return { passport: await this.passport.clear(user.id) };
  }
}
