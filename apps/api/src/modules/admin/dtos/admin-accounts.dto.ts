import { Field, ObjectType } from '@nestjs/graphql';
import { RoleName } from '@repo/core';

@ObjectType('AdminAccount')
export class AdminAccountModel {
  @Field()
  id: string;

  @Field()
  email: string;

  @Field(() => RoleName)
  role: RoleName;

  /** ACTIVE | DISABLED */
  @Field()
  status: string;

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
