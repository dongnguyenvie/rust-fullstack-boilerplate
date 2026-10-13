import { Field, InputType } from '@nestjs/graphql';
import { ADMIN_PASSWORD_MIN_LENGTH } from '@repo/core';
import { IsString, MaxLength, MinLength } from 'class-validator';

@InputType()
export class AdminChangePasswordInput {
  @Field()
  @IsString()
  @MaxLength(256)
  currentPassword: string;

  @Field()
  @IsString()
  @MinLength(ADMIN_PASSWORD_MIN_LENGTH)
  @MaxLength(256)
  newPassword: string;
}
