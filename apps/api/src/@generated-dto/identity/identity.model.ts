import { Field } from '@nestjs/graphql';
import { ObjectType } from '@nestjs/graphql';
import { ID } from '@nestjs/graphql';
import { AuthProvider } from '@repo/core';
import { HideField } from '@nestjs/graphql';
import { User } from '../user/user.model';

@ObjectType()
export class Identity {
  @Field(() => ID, { nullable: false })
  id!: string;

  @Field(() => String, { nullable: false })
  userId!: string;

  @Field(() => AuthProvider, { nullable: false })
  provider!: string;

  /**
   * Lower-cased email for EMAIL, the provider `sub` for GOOGLE / APPLE.
   */
  @Field(() => String, {
    description: 'Lower-cased email for EMAIL, the provider `sub` for GOOGLE / APPLE.',
    nullable: false,
  })
  providerUserId!: string;

  @Field(() => String, { nullable: true })
  email!: string | null;

  @Field(() => Boolean, { defaultValue: false, nullable: false })
  emailVerified!: boolean;

  /**
   * APPLE only: refresh token from the authorizationCode exchange, AES-GCM encrypted (ACC-17).
   */
  @HideField()
  refreshTokenEnc!: string | null;

  /**
   * APPLE only: the client id (bundle or services id) the token was issued to; needed to revoke.
   */
  @Field(() => String, {
    description:
      'APPLE only: the client id (bundle or services id) the token was issued to; needed to revoke.',
    nullable: true,
  })
  clientId!: string | null;

  @Field(() => Date, { nullable: false })
  createdAt!: Date;

  @Field(() => Date, { nullable: false })
  updatedAt!: Date;

  @Field(() => User, { nullable: false })
  user?: User;
}
