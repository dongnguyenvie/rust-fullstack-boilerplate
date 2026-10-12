import { Field, ObjectType } from '@nestjs/graphql';
import { SwipeLimits, SwipeMatch, SwipeModel } from './swipe.dto';

@ObjectType()
export class SwipeOutput {
  @Field(() => SwipeModel) swipe: SwipeModel;
  /** Null for a pass, or when the other member has not liked back. */
  @Field(() => SwipeMatch, { nullable: true }) match: SwipeMatch | null;
  @Field(() => SwipeLimits) limits: SwipeLimits;
}
