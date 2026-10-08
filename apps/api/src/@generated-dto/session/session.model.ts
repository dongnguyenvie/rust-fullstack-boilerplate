import { Field } from '@nestjs/graphql';
import { ObjectType } from '@nestjs/graphql';
import { ID } from '@nestjs/graphql';
import { DevicePlatform } from '@repo/core';
import { HideField } from '@nestjs/graphql';
import { User } from '../user/user.model';

@ObjectType()
export class Session {
  @Field(() => ID, { nullable: false })
  id!: string;

  @Field(() => String, { nullable: false })
  userId!: string;

  @Field(() => String, { nullable: false })
  deviceId!: string;

  @Field(() => String, { nullable: true })
  deviceName!: string | null;

  @Field(() => DevicePlatform, { nullable: false })
  platform!: string;

  @Field(() => String, { nullable: true })
  appVersion!: string | null;

  @HideField()
  refreshTokenHash!: string;

  @HideField()
  previousRefreshTokenHash!: string | null;

  @Field(() => Date, { nullable: false })
  expiresAt!: Date;

  @Field(() => Date, { nullable: false })
  lastUsedAt!: Date;

  @Field(() => Date, { nullable: true })
  revokedAt!: Date | null;

  @Field(() => String, { nullable: true })
  ip!: string | null;

  @Field(() => String, { nullable: true })
  userAgent!: string | null;

  @Field(() => Date, { nullable: false })
  createdAt!: Date;

  @Field(() => Date, { nullable: false })
  updatedAt!: Date;

  @Field(() => User, { nullable: false })
  user?: User;
}
