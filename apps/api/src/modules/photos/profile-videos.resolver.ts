import { Args, Mutation, Parent, Query, ResolveField, Resolver } from '@nestjs/graphql';
import { CurrentUser } from '../@core/decorators/current-user.decorator';
import { MemberGuard, type MemberPrincipal } from '../auth/guards/member-auth.guard';
import { PhotoUploadDataOutput } from './dtos/photo-upload.dto';
import {
  ConfirmVideoUploadInput,
  CreateVideoUploadInput,
  MyVideoOutput,
  ProfileVideoDataOutput,
  ProfileVideoOutput,
} from './dtos/profile-video.dto';
import { ProfileVideosService } from './profile-videos.service';

@Resolver(() => ProfileVideoOutput)
export class ProfileVideosResolver {
  constructor(private readonly videos: ProfileVideosService) {}

  /** The signed-in member's video in any moderation status, or null (PRO-153). */
  @MemberGuard()
  @Query(() => MyVideoOutput)
  async myVideo(@CurrentUser() user: MemberPrincipal): Promise<MyVideoOutput> {
    return { data: await this.videos.myVideo(user.id) };
  }

  /** Step 1: presigned PUT URL for the video (PRO-150, PRO-151). */
  @MemberGuard()
  @Mutation(() => PhotoUploadDataOutput)
  async createVideoUpload(
    @CurrentUser() user: MemberPrincipal,
    @Args('input') input: CreateVideoUploadInput,
  ): Promise<PhotoUploadDataOutput> {
    return { data: await this.videos.createUpload(user.id, input) };
  }

  /** Step 2: after the PUT, creates the video `PENDING` and replaces the previous one. Idempotent. */
  @MemberGuard()
  @Mutation(() => ProfileVideoDataOutput)
  async confirmVideoUpload(
    @CurrentUser() user: MemberPrincipal,
    @Args('input') input: ConfirmVideoUploadInput,
  ): Promise<ProfileVideoDataOutput> {
    return { data: await this.videos.confirmUpload(user.id, input) };
  }

  @MemberGuard()
  @Mutation(() => Boolean)
  async deleteVideo(@CurrentUser() user: MemberPrincipal): Promise<boolean> {
    return this.videos.delete(user.id);
  }

  @ResolveField(() => String)
  async url(@Parent() video: ProfileVideoOutput): Promise<string> {
    return this.videos.url(video);
  }
}
