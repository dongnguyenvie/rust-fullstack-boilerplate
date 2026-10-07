import { Field, InputType } from '@nestjs/graphql';
import { IsString, MaxLength, MinLength } from 'class-validator';

@InputType()
export class AdminChangePasswordInput {
  @Field()
  @IsString()
  @MaxLength(256)
  currentPassword: string;

  @Field()
  @IsString()
  @MinLength(12)
  @MaxLength(256)
  newPassword: string;
}
