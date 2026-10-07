import { Field, InputType } from '@nestjs/graphql';
import { IsEmail, IsIn, MaxLength } from 'class-validator';
import { RoleName } from '@repo/core';

@InputType()
export class AdminCreateAccountInput {
  @Field()
  @IsEmail()
  @MaxLength(254)
  email: string;

  @Field(() => RoleName)
  @IsIn(Object.values(RoleName))
  role: RoleName;
}
