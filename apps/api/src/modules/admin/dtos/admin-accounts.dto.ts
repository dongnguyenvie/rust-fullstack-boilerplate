import { Field, InputType, ObjectType } from '@nestjs/graphql';
import { IsEmail, IsIn, IsUUID, MaxLength } from 'class-validator';
import { RoleName } from '@repo/core';

@InputType()
export class CreateAdminAccountInput {
  @Field()
  @IsEmail()
  @MaxLength(254)
  email: string;

  @Field(() => RoleName)
  @IsIn(Object.values(RoleName))
  role: RoleName;
}

@InputType()
export class SetAdminRoleInput {
  @Field()
  @IsUUID()
  adminId: string;

  @Field(() => RoleName)
  @IsIn(Object.values(RoleName))
  role: RoleName;
}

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

@ObjectType()
export class CreateAdminAccountPayload {
  @Field(() => AdminAccountModel)
  account: AdminAccountModel;

  /** Shown once; the admin must change it at first sign-in. */
  @Field()
  temporaryPassword: string;

  /** False when the invite mail could not be queued: hand the password over yourself. */
  @Field()
  inviteEmailQueued: boolean;
}
