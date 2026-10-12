import { Field, ID, InputType } from '@nestjs/graphql';
import { IsUUID } from 'class-validator';

@InputType()
export class BlockUserInput {
  @Field(() => ID)
  @IsUUID()
  userId: string;
}
