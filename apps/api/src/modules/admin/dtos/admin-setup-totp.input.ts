import { Field, InputType } from '@nestjs/graphql';
import { IsString } from 'class-validator';

@InputType()
export class AdminSetupTotpInput {
  @Field()
  @IsString()
  challengeId: string;
}
