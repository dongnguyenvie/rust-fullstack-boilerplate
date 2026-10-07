import { Field, InputType } from '@nestjs/graphql';
import { IsIn, IsUUID } from 'class-validator';
import { RoleName } from '@repo/core';

@InputType()
export class AdminSetAccountRoleInput {
  @Field()
  @IsUUID()
  adminId: string;

  @Field(() => RoleName)
  @IsIn(Object.values(RoleName))
  role: RoleName;
}
