import { Field, Int, ObjectType } from '@nestjs/graphql';
import { PageInfo } from '@shared/dtos/cursor-output.factory';
import { LikePreview } from '@modules/photos';
import { LikesYouProfile } from './match.dto';

@ObjectType()
export class LikesYouOutput {
  /** Exact count; the client shows "99+" above 99 (MAT-26). */
  @Field(() => Int) count: number;
  /** Everyone: up to 10 blurred tiles, or empty for the entitled view. */
  @Field(() => [LikePreview]) previews: LikePreview[];
  /** Only with the `LIKES_YOU` entitlement; empty otherwise. */
  @Field(() => [LikesYouProfile]) profiles: LikesYouProfile[];
  /** Pages `profiles`; no next page without the entitlement. */
  @Field(() => PageInfo) pageInfo: PageInfo;
  /** Whether `profiles` carries real data. */
  @Field() unlocked: boolean;
}
