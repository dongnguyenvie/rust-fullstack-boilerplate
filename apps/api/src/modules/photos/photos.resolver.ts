import { Args, Mutation, Parent, Query, ResolveField, Resolver } from '@nestjs/graphql';
import { CurrentUser } from '@core/decorators/current-user.decorator';
import { MemberGuard } from '@core/guards/member-auth.guard';
import type { MemberPrincipal } from '@core/auth/principals';
import { PhotoModel } from './dtos/photo.dto';
import { ConfirmPhotoUploadInput, CreatePhotoUploadInput, ReorderPhotosInput } from './dtos/photo-upload.dto';
import { ConfirmPhotoUploadOutput } from './dtos/confirm-photo-upload.output';
import { CreatePhotoUploadOutput } from './dtos/create-photo-upload.output';
import { DeletePhotoInput } from './dtos/delete-photo.input';
import { DeletePhotoOutput } from './dtos/delete-photo.output';
import { MyPhotosOutput } from './dtos/my-photos.output';
import { ReorderPhotosOutput } from './dtos/reorder-photos.output';
import { PhotosService } from './photos.service';

@Resolver(() => PhotoModel)
export class PhotosResolver {
  constructor(private readonly photos: PhotosService) {}

  /** The signed-in member's photos, every moderation status, in order. */
  @MemberGuard()
  @Query(() => MyPhotosOutput)
  async myPhotos(@CurrentUser() user: MemberPrincipal): Promise<MyPhotosOutput> {
    return { photos: await this.photos.myPhotos(user.id) };
  }

  /** Step 1: presigned PUT URL for a new photo (PRO-20, PRO-21). */
  @MemberGuard()
  @Mutation(() => CreatePhotoUploadOutput)
  async createPhotoUpload(
    @CurrentUser() user: MemberPrincipal,
    @Args('input') input: CreatePhotoUploadInput,
  ): Promise<CreatePhotoUploadOutput> {
    return { upload: await this.photos.createUpload(user.id, input) };
  }

  /** Step 2: after the PUT, creates the photo at the next position. Idempotent. */
  @MemberGuard()
  @Mutation(() => ConfirmPhotoUploadOutput)
  async confirmPhotoUpload(
    @CurrentUser() user: MemberPrincipal,
    @Args('input') input: ConfirmPhotoUploadInput,
  ): Promise<ConfirmPhotoUploadOutput> {
    return { photo: await this.photos.confirmUpload(user.id, input) };
  }

  /** Takes the complete ordered list of the member's photo ids (PRO-22). */
  @MemberGuard()
  @Mutation(() => ReorderPhotosOutput)
  async reorderPhotos(
    @CurrentUser() user: MemberPrincipal,
    @Args('input') input: ReorderPhotosInput,
  ): Promise<ReorderPhotosOutput> {
    return { photos: await this.photos.reorder(user.id, input.photoIds) };
  }

  @MemberGuard()
  @Mutation(() => DeletePhotoOutput)
  async deletePhoto(
    @CurrentUser() user: MemberPrincipal,
    @Args('input') input: DeletePhotoInput,
  ): Promise<DeletePhotoOutput> {
    return { ok: await this.photos.delete(user.id, input.id) };
  }

  @ResolveField(() => String)
  async url(@Parent() photo: PhotoModel): Promise<string> {
    return this.photos.url(photo);
  }
}
