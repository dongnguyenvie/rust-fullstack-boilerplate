import { Field, InputType } from '@nestjs/graphql';
import { IsString, Matches } from 'class-validator';

@InputType()
export class ConfirmPhoneChangeInput {
  @Field() @IsString() @Matches(/^\s*\d{6}\s*$/) code: string;
}
