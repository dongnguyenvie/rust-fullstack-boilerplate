import { Field, ID, InputType } from '@nestjs/graphql';
import { IsUUID } from 'class-validator';

@InputType()
export class SubmitVerificationInput {
  @Field(() => ID)
  @IsUUID()
  requestId: string;
}
