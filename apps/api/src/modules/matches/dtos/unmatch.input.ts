import { Field, ID, InputType } from '@nestjs/graphql';
import { IsUUID } from 'class-validator';

@InputType()
export class UnmatchInput {
  @Field(() => ID)
  @IsUUID()
  matchId: string;
}
