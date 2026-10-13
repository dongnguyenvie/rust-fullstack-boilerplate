import { Field, InputType } from '@nestjs/graphql';
import { EMAIL_MAX_LENGTH } from '@repo/core';
import { IsEmail, IsString, MaxLength } from 'class-validator';

@InputType()
export class AdminSignInInput {
  @Field()
  @IsEmail()
  @MaxLength(EMAIL_MAX_LENGTH)
  email: string;

  @Field()
  @IsString()
  @MaxLength(256)
  password: string;
}
