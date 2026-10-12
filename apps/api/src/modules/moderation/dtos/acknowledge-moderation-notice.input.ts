import { Field, ID, InputType } from '@nestjs/graphql';
import { IsUUID } from 'class-validator';

@InputType()
export class AcknowledgeModerationNoticeInput {
  @Field(() => ID)
  @IsUUID()
  id: string;
}
