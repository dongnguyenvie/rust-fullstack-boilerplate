import { Field, InputType, ObjectType } from '@nestjs/graphql';
import { IsEmail, IsString, MaxLength, MinLength } from 'class-validator';

@InputType()
export class AdminSignInInput {
  @Field()
  @IsEmail()
  @MaxLength(254)
  email: string;

  @Field()
  @IsString()
  @MaxLength(256)
  password: string;
}

@InputType()
export class AdminVerifyTotpInput {
  @Field()
  @IsString()
  challengeId: string;

  /** A 6-digit authenticator code, or a recovery code. */
  @Field()
  @IsString()
  @MaxLength(32)
  code: string;
}

@InputType()
export class AdminTotpSetupInput {
  @Field()
  @IsString()
  challengeId: string;

  /** True while the admin still has a temporary password: after TOTP only adminChangePassword works (ADM-20). */
  @Field()
  mustChangePassword: boolean;
}

@InputType()
export class AdminRefreshInput {
  @Field()
  @IsString()
  refreshToken: string;
}

@InputType()
export class AdminChangePasswordInput {
  @Field()
  @IsString()
  @MaxLength(256)
  currentPassword: string;

  @Field()
  @IsString()
  @MinLength(12)
  @MaxLength(256)
  newPassword: string;
}

@ObjectType()
export class AdminSignInPayload {
  /** Always true: TOTP is mandatory (ACC-82). */
  @Field()
  totpRequired: boolean;

  /** True when the admin has no authenticator yet: call adminTotpSetup then adminTotpConfirm. */
  @Field()
  totpSetupRequired: boolean;

  /** Five-minute token for adminVerifyTotp / adminTotpSetup / adminTotpConfirm. */
  @Field()
  challengeId: string;
}

@ObjectType()
export class AdminTotpSetupPayload {
  @Field()
  otpauthUri: string;

  /** The base32 secret, for manual entry. */
  @Field()
  secret: string;
}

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
