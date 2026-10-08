import { Field } from '@nestjs/graphql';
import { ObjectType } from '@nestjs/graphql';
import { ID } from '@nestjs/graphql';
import { VerificationPose } from '@modules/moderation/verification.constants';
import { VerificationStatus } from '@modules/moderation/verification.constants';
import { VerificationMethod } from '@modules/moderation/verification.constants';
import { ScreeningProviderName } from '@modules/moderation/moderation.constants';
import { Float } from '@nestjs/graphql';
import { Int } from '@nestjs/graphql';

@ObjectType()
export class VerificationRequest {
  @Field(() => ID, { nullable: false })
  id!: string;

  @Field(() => String, { nullable: false })
  userId!: string;

  @Field(() => VerificationPose, { nullable: false })
  pose!: string;

  @Field(() => VerificationStatus, { defaultValue: 'STARTED', nullable: false })
  status!: string;

  /**
   * Set with the decision.
   */
  @Field(() => VerificationMethod, { description: 'Set with the decision.', nullable: true })
  method!: string | null;

  /**
   * Set once the member asks for the upload URL (MOD-60).
   */
  @Field(() => String, {
    description: 'Set once the member asks for the upload URL (MOD-60).',
    nullable: true,
  })
  fileId!: string | null;

  /**
   * Logical object key (no S3_KEY_PREFIX; S3Service adds it).
   */
  @Field(() => String, {
    description: 'Logical object key (no S3_KEY_PREFIX; S3Service adds it).',
    nullable: true,
  })
  storageKey!: string | null;

  @Field(() => String, { nullable: true })
  bucket!: string | null;

  /**
   * Approved profile photo ids at submit time (MOD-62); copied to the profile on approval.
   */
  @Field(() => [String], {
    description: 'Approved profile photo ids at submit time (MOD-62); copied to the profile on approval.',
    nullable: true,
  })
  photoIds!: Array<string>;

  /**
   * Automated check (MOD-68): provider name, best similarity, faces in the selfie.
   */
  @Field(() => ScreeningProviderName, {
    description: 'Automated check (MOD-68): provider name, best similarity, faces in the selfie.',
    nullable: true,
  })
  provider!: string | null;

  @Field(() => Float, { nullable: true })
  similarity!: number | null;

  @Field(() => Int, { nullable: true })
  faceCount!: number | null;

  /**
   * Reject reason key (MOD-65).
   */
  @Field(() => String, { description: 'Reject reason key (MOD-65).', nullable: true })
  reason!: string | null;

  @Field(() => String, { nullable: true })
  reviewedById!: string | null;

  @Field(() => Date, { nullable: true })
  submittedAt!: Date | null;

  @Field(() => Date, { nullable: true })
  decidedAt!: Date | null;

  @Field(() => Date, { nullable: true })
  selfieDeletedAt!: Date | null;

  @Field(() => Date, { nullable: false })
  createdAt!: Date;

  @Field(() => Date, { nullable: false })
  updatedAt!: Date;
}
