import { Field, ObjectType } from '@nestjs/graphql';
import { ModerationActionModel } from './moderation.dto';

@ObjectType()
export class AdminModerateUserOutput {
  @Field(() => ModerationActionModel)
  action: ModerationActionModel;
}
