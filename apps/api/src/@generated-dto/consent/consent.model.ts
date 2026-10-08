import { Field } from '@nestjs/graphql';
import { ObjectType } from '@nestjs/graphql';
import { ID } from '@nestjs/graphql';
import { ConsentDocument } from '@repo/core';
import { User } from '../user/user.model';

@ObjectType()
export class Consent {
  @Field(() => ID, { nullable: false })
  id!: string;

  @Field(() => String, { nullable: false })
  userId!: string;

  @Field(() => ConsentDocument, { nullable: false })
  document!: string;

  @Field(() => String, { nullable: false })
  version!: string;

  @Field(() => Date, { nullable: false })
  acceptedAt!: Date;

  @Field(() => Date, { nullable: false })
  createdAt!: Date;

  @Field(() => String, { nullable: true })
  ip!: string | null;

  @Field(() => String, { nullable: true })
  userAgent!: string | null;

  @Field(() => String, { nullable: true })
  platform!: string | null;

  @Field(() => String, { nullable: true })
  appVersion!: string | null;

  @Field(() => User, { nullable: false })
  user?: User;
}
