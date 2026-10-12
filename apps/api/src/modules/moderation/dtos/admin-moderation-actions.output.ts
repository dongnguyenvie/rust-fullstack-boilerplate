import { Field, ObjectType } from '@nestjs/graphql';
import { ModerationActionModel } from './moderation.dto';

@ObjectType()
export class AdminModerationActionsOutput {
  @Field(() => [ModerationActionModel])
  actions: ModerationActionModel[];
}
