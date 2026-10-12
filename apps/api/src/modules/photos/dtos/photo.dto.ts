import { PhotoModerationStatus } from '@repo/core';
import { Field, ID, Int, ObjectType } from '@nestjs/graphql';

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
