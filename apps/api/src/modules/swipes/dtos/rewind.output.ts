import { Field, ObjectType } from '@nestjs/graphql';
import { SwipeLimits, SwipeModel } from './swipe.dto';

@ObjectType()
export class RewindOutput {
  /** The swipe that was undone; the client puts that card back on top of its deck (DIS-50). */
  @Field(() => SwipeModel) swipe: SwipeModel;
  @Field(() => SwipeLimits) limits: SwipeLimits;
}
