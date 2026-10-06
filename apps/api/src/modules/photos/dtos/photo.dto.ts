import { Field, ID, Int, ObjectType } from '@nestjs/graphql';
import { createDataOutput } from '@modules/@shared/dtos/data-output.factory';
import { PhotoModerationStatus } from '../photos.constants';

@ObjectType('Photo')
export class PhotoModel {
  @Field(() => ID) id: string;
  @Field(() => Int) position: number;
  @Field(() => Int) width: number;
  @Field(() => Int) height: number;
  @Field() contentType: string;
  @Field(() => Int) sizeBytes: number;
  @Field(() => PhotoModerationStatus) moderationStatus: PhotoModerationStatus;
  @Field(() => String, { nullable: true }) rejectionReason: string | null;
  @Field(() => Date) createdAt: Date;
  @Field(() => Date) updatedAt: Date;

  // Resolved by PhotosResolver.url; not part of the row.
  storageKey: string;
  bucket: string;
}

export const PhotoDataOutput = createDataOutput(PhotoModel, 'PhotoDataOutput');
export type PhotoDataOutput = InstanceType<typeof PhotoDataOutput>;

@ObjectType()
export class PhotoListOutput {
  @Field(() => [PhotoModel]) data: PhotoModel[];
}
