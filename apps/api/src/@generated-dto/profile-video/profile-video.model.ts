import { Field } from '@nestjs/graphql';
import { ObjectType } from '@nestjs/graphql';
import { ID } from '@nestjs/graphql';
import { Int } from '@nestjs/graphql';
import { PhotoModerationStatus } from '@repo/core';

@ObjectType()
export class ProfileVideo {
  @Field(() => ID, { nullable: false })
  id!: string;

  @Field(() => String, { nullable: false })
  userId!: string;

  @Field(() => String, { nullable: false })
  fileId!: string;

  /**
   * Logical object key (no S3_KEY_PREFIX; S3Service adds it). Copied from the File.
   */
  @Field(() => String, {
    description: 'Logical object key (no S3_KEY_PREFIX; S3Service adds it). Copied from the File.',
    nullable: false,
  })
  storageKey!: string;

  @Field(() => String, { nullable: false })
  bucket!: string;

  @Field(() => String, { nullable: false })
  contentType!: string;

  @Field(() => Int, { nullable: false })
  sizeBytes!: number;

  /**
   * Client-measured (PRO-151), ≤ 15 000.
   */
  @Field(() => Int, { description: 'Client-measured (PRO-151), ≤ 15 000.', nullable: false })
  durationMs!: number;

  @Field(() => Int, { nullable: false })
  width!: number;

  @Field(() => Int, { nullable: false })
  height!: number;

  @Field(() => PhotoModerationStatus, { defaultValue: 'PENDING', nullable: false })
  moderationStatus!: string;

  @Field(() => String, { nullable: true })
  rejectionReason!: string | null;

  @Field(() => Date, { nullable: true })
  moderatedAt!: Date | null;

  @Field(() => Date, { nullable: false })
  createdAt!: Date;

  @Field(() => Date, { nullable: false })
  updatedAt!: Date;

  @Field(() => Date, { nullable: true })
  deletedAt!: Date | null;
}
