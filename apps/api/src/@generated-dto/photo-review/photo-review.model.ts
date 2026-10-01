import { Field } from '@nestjs/graphql';
import { ObjectType } from '@nestjs/graphql';
import { ID } from '@nestjs/graphql';
import { GraphQLJSON } from 'graphql-type-json';
import { Float } from '@nestjs/graphql';
import { Int } from '@nestjs/graphql';

@ObjectType()
export class PhotoReview {
  @Field(() => ID, { nullable: false })
  id!: string;

  /**
   * PROFILE | CHAT | VIDEO
   */
  @Field(() => String, { description: 'PROFILE | CHAT | VIDEO', nullable: false })
  kind!: string;

  @Field(() => String, { nullable: true })
  photoId!: string | null;

  /**
   * MOD-71: a profile video (kind VIDEO).
   */
  @Field(() => String, { description: 'MOD-71: a profile video (kind VIDEO).', nullable: true })
  videoId!: string | null;

  @Field(() => String, { nullable: true })
  messageId!: string | null;

  /**
   * The photo's owner (sender for a chat photo).
   */
  @Field(() => String, { description: "The photo's owner (sender for a chat photo).", nullable: false })
  userId!: string;

  @Field(() => String, { nullable: false })
  storageKey!: string;

  @Field(() => String, { nullable: false })
  bucket!: string;

  /**
   * SCREENING | NEEDS_REVIEW | APPROVED | REJECTED
   */
  @Field(() => String, {
    defaultValue: 'SCREENING',
    description: 'SCREENING | NEEDS_REVIEW | APPROVED | REJECTED',
    nullable: false,
  })
  status!: string;

  /**
   * NORMAL | URGENT
   */
  @Field(() => String, { defaultValue: 'NORMAL', description: 'NORMAL | URGENT', nullable: false })
  priority!: string;

  /**
   * stub | rekognition
   */
  @Field(() => String, { description: 'stub | rekognition', nullable: false })
  provider!: string;

  /**
   * [{ name, parent, confidence }] as returned by the provider.
   */
  @Field(() => GraphQLJSON, {
    description: '[{ name, parent, confidence }] as returned by the provider.',
    nullable: true,
  })
  labels!: any | null;

  @Field(() => Float, { nullable: true })
  topConfidence!: number | null;

  /**
   * Why it is in the queue or was rejected (label name, `screening_failed`, a moderator's reason key).
   */
  @Field(() => String, {
    description:
      "Why it is in the queue or was rejected (label name, `screening_failed`, a moderator's reason key).",
    nullable: true,
  })
  reason!: string | null;

  /**
   * Set when a moderator decided; null for an automatic decision.
   */
  @Field(() => String, {
    description: 'Set when a moderator decided; null for an automatic decision.',
    nullable: true,
  })
  reviewedBy!: string | null;

  @Field(() => Date, { nullable: true })
  reviewedAt!: Date | null;

  /**
   * 64-bit dHash of the normalized image as 16 hex chars (MOD-9); kept after the purge.
   */
  @Field(() => String, {
    description: '64-bit dHash of the normalized image as 16 hex chars (MOD-9); kept after the purge.',
    nullable: true,
  })
  phash!: string | null;

  /**
   * Faces at confidence ≥ 90 (MOD-5); null when face detection did not run.
   */
  @Field(() => Int, {
    description: 'Faces at confidence ≥ 90 (MOD-5); null when face detection did not run.',
    nullable: true,
  })
  faceCount!: number | null;

  /**
   * MOD-7: copy of a rejected image under `moderation/rejected/`, kept 30 days as evidence.
   */
  @Field(() => String, {
    description: 'MOD-7: copy of a rejected image under `moderation/rejected/`, kept 30 days as evidence.',
    nullable: true,
  })
  heldKey!: string | null;

  /**
   * When the purge deleted the held copy (and the rejected profile photo).
   */
  @Field(() => Date, {
    description: 'When the purge deleted the held copy (and the rejected profile photo).',
    nullable: true,
  })
  purgedAt!: Date | null;

  @Field(() => Date, { nullable: false })
  createdAt!: Date;

  @Field(() => Date, { nullable: false })
  updatedAt!: Date;
}
