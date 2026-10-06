import { ParseUUIDPipe } from '@nestjs/common';
import { Args, ID, Mutation, Query, Resolver } from '@nestjs/graphql';
import { CurrentUser } from '@core/decorators/current-user.decorator';
import { MemberGuard } from '@core/guards/member-auth.guard';
import type { MemberPrincipal } from '@core/auth/principals';
import { DiscoverySettingsOutput, MyProfile, PublicProfile } from './dtos/profile.dto';
import { UpdateDiscoverySettingsInput, UpdateProfileInput } from './dtos/profile.input';
import { ProfilesService } from './profiles.service';

@Resolver(() => MyProfile)
export class ProfilesResolver {
  constructor(private readonly profiles: ProfilesService) {}

  @MemberGuard()
  @Query(() => MyProfile)
  myProfile(@CurrentUser() user: MemberPrincipal) {
    return this.profiles.myProfile(user.id);
  }

  /** PRO-30..37; text fields go through the contact-info rules (PRO-70..74). */
  @MemberGuard()
  @Mutation(() => MyProfile)
  updateProfile(@CurrentUser() user: MemberPrincipal, @Args('input') input: UpdateProfileInput) {
    return this.profiles.updateProfile(user.id, input);
  }

  @MemberGuard()
  @Query(() => DiscoverySettingsOutput)
  myDiscoverySettings(@CurrentUser() user: MemberPrincipal) {
    return this.profiles.myDiscoverySettings(user.id);
  }

  @MemberGuard()
  @Mutation(() => DiscoverySettingsOutput)
  updateDiscoverySettings(@CurrentUser() user: MemberPrincipal, @Args('input') input: UpdateDiscoverySettingsInput) {
    return this.profiles.updateDiscoverySettings(user.id, input);
  }

  /** PRO-60..62: hidden from decks and likes-you; matches and chats keep working. */
  @MemberGuard()
  @Mutation(() => MyProfile)
  pauseProfile(@CurrentUser() user: MemberPrincipal) {
    return this.profiles.pauseProfile(user.id);
  }

  @MemberGuard()
  @Mutation(() => MyProfile)
  resumeProfile(@CurrentUser() user: MemberPrincipal) {
    return this.profiles.resumeProfile(user.id);
  }

  /** Another member's public view; `NOT_FOUND` when inactive or a blocked pair (P2.1, P3.4). */
  @MemberGuard()
  @Query(() => PublicProfile)
  profile(@CurrentUser() user: MemberPrincipal, @Args('userId', { type: () => ID }, ParseUUIDPipe) userId: string) {
    return this.profiles.publicProfile(user.id, userId);
  }
}
