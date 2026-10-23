import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { CurrentUser } from '@core/decorators/current-user.decorator';
import { MemberGuard } from '@core/guards/member-auth.guard';
import type { MemberPrincipal } from '@core/auth/principals';
import { MyProfile } from './dtos/profile.dto';
import { MyDiscoverySettingsOutput } from './dtos/my-discovery-settings.output';
import { MyProfileOutput } from './dtos/my-profile.output';
import { PauseProfileOutput } from './dtos/pause-profile.output';
import { ProfileInput } from './dtos/profile.input';
import { ProfileOutput } from './dtos/profile.output';
import { ResumeProfileOutput } from './dtos/resume-profile.output';
import { UpdateDiscoverySettingsInput } from './dtos/update-discovery-settings.input';
import { UpdateDiscoverySettingsOutput } from './dtos/update-discovery-settings.output';
import { UpdateProfileInput } from './dtos/update-profile.input';
import { UpdateProfileOutput } from './dtos/update-profile.output';
import { ProfilesService } from './profiles.service';
import { MyProfileService } from './services/my-profile.service';

@Resolver(() => MyProfile)
export class ProfilesResolver {
  constructor(
    private readonly myProfiles: MyProfileService,
    private readonly profiles: ProfilesService,
  ) {}

  @MemberGuard()
  @Query(() => MyProfileOutput)
  async myProfile(@CurrentUser() user: MemberPrincipal): Promise<MyProfileOutput> {
    return { profile: await this.myProfiles.myProfile(user.id) };
  }

  /** PRO-30..37; text fields go through the contact-info rules (PRO-70..74). */
  @MemberGuard()
  @Mutation(() => UpdateProfileOutput)
  async updateProfile(
    @CurrentUser() user: MemberPrincipal,
    @Args('input') input: UpdateProfileInput,
  ): Promise<UpdateProfileOutput> {
    return { profile: await this.myProfiles.updateProfile(user.id, input) };
  }

  @MemberGuard()
  @Query(() => MyDiscoverySettingsOutput)
  async myDiscoverySettings(@CurrentUser() user: MemberPrincipal): Promise<MyDiscoverySettingsOutput> {
    return { settings: await this.profiles.myDiscoverySettings(user.id) };
  }

  @MemberGuard()
  @Mutation(() => UpdateDiscoverySettingsOutput)
  async updateDiscoverySettings(
    @CurrentUser() user: MemberPrincipal,
    @Args('input') input: UpdateDiscoverySettingsInput,
  ): Promise<UpdateDiscoverySettingsOutput> {
    return { settings: await this.profiles.updateDiscoverySettings(user.id, input) };
  }

  /** PRO-60..62: hidden from decks and likes-you; matches and chats keep working. */
  @MemberGuard()
  @Mutation(() => PauseProfileOutput)
  async pauseProfile(@CurrentUser() user: MemberPrincipal): Promise<PauseProfileOutput> {
    return { profile: await this.myProfiles.pauseProfile(user.id) };
  }

  @MemberGuard()
  @Mutation(() => ResumeProfileOutput)
  async resumeProfile(@CurrentUser() user: MemberPrincipal): Promise<ResumeProfileOutput> {
    return { profile: await this.myProfiles.resumeProfile(user.id) };
  }

  /** Another member's public view; `NOT_FOUND` when inactive or a blocked pair (P2.1, P3.4). */
  @MemberGuard()
  @Query(() => ProfileOutput)
  async profile(
    @CurrentUser() user: MemberPrincipal,
    @Args('input') input: ProfileInput,
  ): Promise<ProfileOutput> {
    return { profile: await this.profiles.publicProfile(user.id, input.userId) };
  }
}
