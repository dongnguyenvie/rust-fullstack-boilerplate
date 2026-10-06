import { Field, ID, InputType, Int, ObjectType } from '@nestjs/graphql';
import { PROFILE_VIDEO_LIMITS } from '@repo/core';
import { IsIn, IsInt, IsUUID, Max, Min } from 'class-validator';
import { createDataOutput } from '@modules/@shared/dtos/data-output.factory';
import { PhotoModerationStatus } from '../photos.constants';

/** PRO-150..153: the member's profile video. Others only ever get an `APPROVED` one. */
@ObjectType('ProfileVideo')
export class ProfileVideoModel {
  @Field(() => ID) id: string;
  @Field(() => Int) durationMs: number;
  @Field(() => Int) width: number;
  @Field(() => Int) height: number;
  @Field() contentType: string;
  @Field(() => Int) sizeBytes: number;
  @Field(() => PhotoModerationStatus) moderationStatus: PhotoModerationStatus;
  @Field(() => String, { nullable: true }) rejectionReason: string | null;
  @Field(() => Date) createdAt: Date;

  // Resolved by ProfileVideosResolver.url; not part of the row.
  storageKey: string;
  bucket: string;
}

export const ProfileVideoDataOutput = createDataOutput(ProfileVideoModel, 'ProfileVideoDataOutput');
export type ProfileVideoDataOutput = InstanceType<typeof ProfileVideoDataOutput>;

/** `myVideo`: null when the member has none. */
@ObjectType()
export class MyVideoOutput {
  @Field(() => ProfileVideoModel, { nullable: true }) data: ProfileVideoModel | null;
}

@InputType()
export class CreateVideoUploadInput {
  @Field()
  @IsIn(PROFILE_VIDEO_LIMITS.contentTypes)
  contentType: string;

  @Field(() => Int)
  @IsInt()
  @Min(1)
  @Max(PROFILE_VIDEO_LIMITS.maxBytes)
  sizeBytes: number;

  /** Client-measured length; above 15 000 → `VIDEO_INVALID` (PRO-151). */
  @Field(() => Int)
  @IsInt()
  @Min(1)
  durationMs: number;
}

@InputType()
export class ConfirmVideoUploadInput {
  @Field(() => ID)
  @IsUUID()
  uploadId: string;

  @Field(() => Int)
  @IsInt()
  @Min(1)
  durationMs: number;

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
}
