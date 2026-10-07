import { Field, ObjectType } from '@nestjs/graphql';

@ObjectType()
export class AdminMe {
  @Field()
  id: string;

  @Field()
  email: string;

  @Field()
  role: string;

  /** `resource:verb` keys the role grants; the UI hides what is missing, the server decides (ADM-7). */
  @Field(() => [String])
  permissions: string[];

  @Field()
  totpEnabled: boolean;

  @Field()
  mustChangePassword: boolean;
}

@ObjectType()
export class AdminAuthPayload {
  @Field()
  accessToken: string;

  @Field()
  accessTokenExpiresAt: Date;

  @Field()
  refreshToken: string;

  /** Absolute end of the session (12 h after sign-in). */
  @Field()
  refreshTokenExpiresAt: Date;

  @Field(() => AdminMe)
  admin: AdminMe;

  /** Shown once, only when the authenticator was just confirmed. */
  @Field(() => [String], { nullable: true })
  recoveryCodes?: string[];
}
