import { Field } from '@nestjs/graphql';
import { ObjectType } from '@nestjs/graphql';
import { ID } from '@nestjs/graphql';
import { Int } from '@nestjs/graphql';
import { FileFeatureType } from '@repo/core';
import { FileStatus } from '@repo/core';

@ObjectType()
export class File {
  @Field(() => ID, { nullable: false })
  id!: string;

  @Field(() => String, { nullable: false })
  ownerUserId!: string;

  /**
   * Logical object key (no S3_KEY_PREFIX; S3Service adds it).
   */
  @Field(() => String, {
    description: 'Logical object key (no S3_KEY_PREFIX; S3Service adds it).',
    nullable: false,
  })
  storageKey!: string;

  @Field(() => String, { nullable: false })
  bucket!: string;

  @Field(() => String, { nullable: false })
  originalName!: string;

  @Field(() => String, { nullable: false })
  contentType!: string;

  @Field(() => Int, { nullable: false })
  size!: number;

  @Field(() => String, { nullable: true })
  folder!: string | null;

  @Field(() => FileFeatureType, { nullable: false })
  featureType!: string;

  @Field(() => Boolean, { defaultValue: false, nullable: false })
  isPublic!: boolean;

  @Field(() => FileStatus, { defaultValue: 'PENDING', nullable: false })
  status!: string;

  @Field(() => String, { nullable: true })
  etag!: string | null;

  @Field(() => Date, { nullable: false })
  createdAt!: Date;

  @Field(() => Date, { nullable: false })
  updatedAt!: Date;
}
