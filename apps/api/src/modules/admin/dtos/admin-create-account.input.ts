import { Field, InputType } from '@nestjs/graphql';
import { IsEmail, IsIn, MaxLength } from 'class-validator';
import { EMAIL_MAX_LENGTH, RoleName } from '@repo/core';

@InputType()
export class AdminCreateAccountInput {
  @Field()
  @IsEmail()
  @MaxLength(EMAIL_MAX_LENGTH)
  email: string;

  @Field(() => RoleName)
  @IsIn(Object.values(RoleName))
  role: RoleName;
}
