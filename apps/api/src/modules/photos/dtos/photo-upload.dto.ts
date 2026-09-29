import { Field, ID, InputType, Int, ObjectType } from '@nestjs/graphql';
import { ArrayMaxSize, ArrayUnique, IsArray, IsIn, IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';
import { createDataOutput } from '@modules/@shared/dtos/data-output.factory';
import { PHOTO_CONTENT_TYPES, PHOTO_MAX_BYTES, PHOTOS_MAX } from '../photos.constants';

@InputType()
export class CreatePhotoUploadInput {
  @Field()
  @IsIn(PHOTO_CONTENT_TYPES)
  contentType: string;

  @Field(() => Int)
  @IsInt()
  @Min(1)
  @Max(PHOTO_MAX_BYTES)
  sizeBytes: number;
}

@ObjectType()
export class PhotoUploadOutput {
  /** Pass back to confirmPhotoUpload after the PUT succeeds. */
  @Field(() => ID) uploadId: string;
  /** Presigned PUT URL; send the same Content-Type and Content-Length. */
  @Field() uploadUrl: string;
  @Field(() => Date) expiresAt: Date;
}

export const PhotoUploadDataOutput = createDataOutput(PhotoUploadOutput, 'PhotoUploadDataOutput');
export type PhotoUploadDataOutput = InstanceType<typeof PhotoUploadDataOutput>;

@InputType()
export class ConfirmPhotoUploadInput {
  @Field(() => ID)
  @IsUUID()
  uploadId: string;

  @Field(() => Int)
  @IsInt()
  @Min(1)
  @Max(20000)
  width: number;

  @Field(() => Int)
  @IsInt()
  @Min(1)
  @Max(20000)
  height: number;

  /** Intended 0-based slot. Later photos shift down; omitted or too large means last. Lets parallel uploads keep their order. */
  @Field(() => Int, { nullable: true })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(PHOTOS_MAX - 1)
  position?: number;
}

@InputType()
export class ReorderPhotosInput {
  /** The member's complete photo set, in the new order (PRO-22). */
  @Field(() => [ID])
  @IsArray()
  @ArrayMaxSize(PHOTOS_MAX)
  @ArrayUnique()
  @IsUUID('all', { each: true })
  photoIds: string[];
}

@InputType()
export class PhotoIdInput {
  @Field(() => ID)
  @IsUUID()
  id: string;
}
