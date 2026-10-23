import { Field, ID, ObjectType } from '@nestjs/graphql';
import { PublicProfile } from '@modules/profiles';

/** MAT-10 "It's a match" payload and one row of the match list. */
@ObjectType('Match')
export class MatchModel {
  @Field(() => ID) id: string;
  @Field(() => PublicProfile) other: PublicProfile;
  @Field(() => Date) createdAt: Date;
  /** True if either swipe was a super like. */
  @Field() isSuperLike: boolean;
  /** MAT-12: the viewer has not seen this match yet ("new" dot, replay on app open). */
  @Field() isNew: boolean;
  /** MAT-60: when the match ends unless someone writes; null = never expires. */
  @Field(() => Date, { nullable: true }) expiresAt: Date | null;
  /** MAT-64: `extendMatch` would succeed now. */
  @Field() canExtend: boolean;
}

@ObjectType()
export class LikesYouProfile {
  @Field(() => PublicProfile) profile: PublicProfile;
  @Field() isSuperLike: boolean;
  @Field(() => Date) likedAt: Date;
}
