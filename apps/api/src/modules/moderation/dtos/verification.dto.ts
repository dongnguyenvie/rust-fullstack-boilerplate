import { Field, Float, ID, Int, ObjectType } from '@nestjs/graphql';
import { MemberVerificationStatus, VerificationMethod, VerificationPose } from '../verification.constants';
import { QueueClaim } from './moderation.dto';

/** MOD-60: a started request with the pose to show. */
@ObjectType()
export class VerificationStart {
  @Field(() => ID) id: string;
  @Field(() => VerificationPose) pose: VerificationPose;
}

@ObjectType()
export class VerificationUpload {
  @Field(() => ID) uploadId: string;
  @Field(() => String) uploadUrl: string;
  @Field(() => Date) expiresAt: Date;
}

/** MOD-63. */
@ObjectType()
export class MyVerification {
  @Field(() => MemberVerificationStatus) status: MemberVerificationStatus;
  /** PRO-131: the badge shows on the card right now. */
  @Field() badge: boolean;
  @Field(() => Date, { nullable: true }) verifiedAt: Date | null;
  /** Reason key of the last rejection while it is the latest outcome. */
  @Field(() => String, { nullable: true }) reason: string | null;
  @Field(() => Int) attemptsLeft: number;
}

@ObjectType()
export class VerificationPhoto {
  @Field(() => ID) id: string;
  /** Short-lived signed URL. */
  @Field(() => String) url: string;
}

/** MOD-64: selfie, pose and the profile photos side by side. */
@ObjectType()
export class VerificationQueueItem {
  @Field(() => ID) id: string;
  @Field(() => ID) userId: string;
  @Field(() => String, { nullable: true }) userName: string | null;
  @Field(() => VerificationPose) pose: VerificationPose;
  /** Short-lived signed URL; null once the selfie was deleted (MOD-67). */
  @Field(() => String, { nullable: true }) selfieUrl: string | null;
  @Field(() => [VerificationPhoto]) photos: VerificationPhoto[];
  /** Earlier rejected attempts of this member. */
  @Field(() => Int) previousRejections: number;
  @Field(() => String, { nullable: true }) provider: string | null;
  @Field(() => Float, { nullable: true }) similarity: number | null;
  @Field(() => VerificationMethod, { nullable: true }) method: VerificationMethod | null;
  @Field(() => String) status: string;
  @Field(() => String, { nullable: true }) reason: string | null;
  @Field(() => Date, { nullable: true }) submittedAt: Date | null;
  @Field(() => Date, { nullable: true }) decidedAt: Date | null;
  @Field(() => QueueClaim, { nullable: true }) claim: QueueClaim | null;
}
