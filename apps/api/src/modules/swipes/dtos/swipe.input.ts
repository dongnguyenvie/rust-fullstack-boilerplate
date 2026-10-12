import { Field, ID, InputType } from '@nestjs/graphql';
import { IsIn, IsUUID } from 'class-validator';
import { SwipeAction } from '@repo/core';

@InputType()
export class SwipeInput {
  @Field(() => ID)
  @IsUUID()
  targetId: string;

  @Field(() => SwipeAction)
  @IsIn(Object.values(SwipeAction))
  action: SwipeAction;
}
