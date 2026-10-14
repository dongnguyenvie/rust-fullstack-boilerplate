import { Field, ObjectType } from '@nestjs/graphql';
import { RoleName, AdminStatus } from '@repo/core';

@ObjectType('AdminAccount')
export class AdminAccountModel {
  @Field()
  id: string;

  @Field()
  email: string;

  @Field(() => RoleName)
  role: RoleName;

  @Field(() => AdminStatus)
  status: AdminStatus;

  @Field()
  totpEnabled: boolean;

  @Field()
  mustChangePassword: boolean;

  @Field(() => Date, { nullable: true })
  lockedUntil: Date | null;

  @Field(() => Date, { nullable: true })
  lastSignInAt: Date | null;

  @Field()
  createdAt: Date;
}
