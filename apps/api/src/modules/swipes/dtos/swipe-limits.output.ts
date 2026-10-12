import { Field, ObjectType } from '@nestjs/graphql';
import { SwipeLimits } from './swipe.dto';

@ObjectType()
export class SwipeLimitsOutput {
  @Field(() => SwipeLimits) limits: SwipeLimits;
}
