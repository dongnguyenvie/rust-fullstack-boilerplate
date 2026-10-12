import { Field, ID, InputType } from '@nestjs/graphql';
import { IsUUID } from 'class-validator';

@InputType()
export class AdminModerationActionsInput {
  @Field(() => ID)
  @IsUUID()
  userId: string;
}
