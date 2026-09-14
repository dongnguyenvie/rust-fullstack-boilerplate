import { Args, Mutation, Parent, Query, ResolveField, Resolver } from '@nestjs/graphql';
import { CurrentUser } from '../@core/decorators/current-user.decorator';
import { PoliciesGuard } from '../@core/guards/policies.guard';
import { PhotoDataOutput, PhotoListOutput, PhotoOutput } from './dtos/photo.dto';
import {
  ConfirmPhotoUploadInput,
  CreatePhotoUploadInput,
  PhotoIdInput,
  PhotoUploadDataOutput,
  ReorderPhotosInput,
} from './dtos/photo-upload.dto';
import { PhotosService } from './photos.service';

@Resolver(() => PhotoOutput)
export class PhotosResolver {
  constructor(private readonly photos: PhotosService) {}

  /** The signed-in member's photos, every moderation status, in order. */
  @PoliciesGuard()
  @Query(() => PhotoListOutput)
  async myPhotos(@CurrentUser() user: { id: string }): Promise<PhotoListOutput> {
    return { data: await this.photos.myPhotos(user.id) };
  }

  /** Step 1: presigned PUT URL for a new photo (PRO-20, PRO-21). */
  @PoliciesGuard()
  @Mutation(() => PhotoUploadDataOutput)
  async createPhotoUpload(
    @CurrentUser() user: { id: string },
    @Args('input') input: CreatePhotoUploadInput,
  ): Promise<PhotoUploadDataOutput> {
    return { data: await this.photos.createUpload(user.id, input) };
  }

  /** Step 2: after the PUT, creates the photo at the next position. Idempotent. */
  @PoliciesGuard()
  @Mutation(() => PhotoDataOutput)
  async confirmPhotoUpload(
    @CurrentUser() user: { id: string },
    @Args('input') input: ConfirmPhotoUploadInput,
  ): Promise<PhotoDataOutput> {
    return { data: await this.photos.confirmUpload(user.id, input) };
  }

  /** Takes the complete ordered list of the member's photo ids (PRO-22). */
  @PoliciesGuard()
  @Mutation(() => PhotoListOutput)
  async reorderPhotos(
    @CurrentUser() user: { id: string },
    @Args('input') input: ReorderPhotosInput,
  ): Promise<PhotoListOutput> {
    return { data: await this.photos.reorder(user.id, input.photoIds) };
  }

  @PoliciesGuard()
  @Mutation(() => Boolean)
  async deletePhoto(@CurrentUser() user: { id: string }, @Args('input') input: PhotoIdInput): Promise<boolean> {
    return this.photos.delete(user.id, input.id);
  }

  @ResolveField(() => String)
  async url(@Parent() photo: PhotoOutput): Promise<string> {
    return this.photos.url(photo);
  }
}
