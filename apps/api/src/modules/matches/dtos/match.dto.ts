import { Field, ID, Int, ObjectType } from '@nestjs/graphql';
import { PublicProfile } from '../../profiles/dtos/profile.dto';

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
export class MatchPage {
  @Field(() => [MatchModel]) items: MatchModel[];
  /** Pass back as `after`; null on the last page. */
  @Field(() => String, { nullable: true }) nextCursor: string | null;
}

/** Realtime: the match ended; carries no reason and no actor (MAT-31). */
@ObjectType()
export class MatchRemoved {
  @Field(() => ID) matchId: string;
}

/** MAT-27: a server-blurred tile. No user id, name, age or original photo URL. */
@ObjectType()
export class LikePreview {
  @Field(() => String, { nullable: true }) imageUrl: string | null;
}

@ObjectType()
export class LikesYouProfile {
  @Field(() => PublicProfile) profile: PublicProfile;
  @Field() isSuperLike: boolean;
  @Field(() => Date) likedAt: Date;
}

@ObjectType()
export class LikesYouOutput {
  /** Exact count; the client shows "99+" above 99 (MAT-26). */
  @Field(() => Int) count: number;
  /** Everyone: up to 10 blurred tiles, or empty for the entitled view. */
  @Field(() => [LikePreview]) previews: LikePreview[];
  /** Only with the `LIKES_YOU` entitlement; empty otherwise. */
  @Field(() => [LikesYouProfile]) profiles: LikesYouProfile[];
  @Field(() => String, { nullable: true }) nextCursor: string | null;
  /** Whether `profiles` carries real data. */
  @Field() unlocked: boolean;
}
