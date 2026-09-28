import { Field, InputType, ObjectType } from '@nestjs/graphql';
import { Type } from 'class-transformer';
import { IsEnum, IsIn, IsOptional, Length, IsString, IsUUID, MaxLength, ValidateNested } from 'class-validator';
import { DevicePlatform, FacebookTokenKind, MemberStatus } from '@repo/core';

@InputType()
export class DeviceInput {
  /** UUID generated and persisted by the client. */
  @Field() @IsUUID() deviceId: string;
  @Field(() => DevicePlatform) @IsEnum(DevicePlatform) platform: DevicePlatform;
  @Field({ nullable: true }) @IsOptional() @IsString() @MaxLength(120) deviceName?: string;
  @Field({ nullable: true }) @IsOptional() @IsString() @MaxLength(32) appVersion?: string;
}

@InputType()
export class ConsentInput {
  @Field() @IsString() @MaxLength(32) termsVersion: string;
  @Field() @IsString() @MaxLength(32) privacyVersion: string;
}

@InputType()
export class RequestEmailOtpInput {
  @Field() @IsString() @MaxLength(320) email: string;
  @Field({ defaultValue: 'en' }) @IsIn(['en', 'vi']) locale: 'en' | 'vi';
}

@InputType()
export class RequestPhoneOtpInput {
  /** International (`+84 912 345 678`) or national digits together with `country`. */
  @Field() @IsString() @MaxLength(32) phone: string;
  /** ISO 3166-1 alpha-2 of the picked country; used when `phone` has no `+`. */
  @Field({ nullable: true }) @IsOptional() @IsString() @Length(2, 2) country?: string;
  @Field({ defaultValue: 'en' }) @IsIn(['en', 'vi']) locale: 'en' | 'vi';
}

@InputType()
export class VerifyPhoneOtpInput {
  @Field() @IsUUID() challengeId: string;
  @Field() @IsString() @MaxLength(16) code: string;
  @Field(() => ConsentInput, { nullable: true }) @IsOptional() @ValidateNested() @Type(() => ConsentInput) consent?: ConsentInput;
  @Field(() => DeviceInput) @ValidateNested() @Type(() => DeviceInput) device: DeviceInput;
}

@ObjectType()
export class PhoneCountry {
  @Field() code: string;
  /** Calling code without `+`, e.g. `84`. */
  @Field() dialCode: string;
}

@InputType()
export class VerifyEmailOtpInput {
  @Field() @IsUUID() challengeId: string;
  @Field() @IsString() @MaxLength(16) code: string;
  /** Required when the code creates a new account (ACC-25). */
  @Field(() => ConsentInput, { nullable: true }) @IsOptional() @ValidateNested() @Type(() => ConsentInput) consent?: ConsentInput;
  @Field(() => DeviceInput) @ValidateNested() @Type(() => DeviceInput) device: DeviceInput;
}

@InputType()
export class SignInWithGoogleInput {
  @Field() @IsString() idToken: string;
  @Field(() => ConsentInput, { nullable: true }) @IsOptional() @ValidateNested() @Type(() => ConsentInput) consent?: ConsentInput;
  @Field(() => DeviceInput) @ValidateNested() @Type(() => DeviceInput) device: DeviceInput;
}

@InputType()
export class SignInWithFacebookInput {
  /** Graph access token (Android, web) or the Limited Login OIDC token (iOS). */
  @Field() @IsString() @MaxLength(4096) token: string;
  @Field(() => FacebookTokenKind) @IsEnum(FacebookTokenKind) kind: FacebookTokenKind;
  /** Limited Login only: the raw nonce the client passed to the login call. */
  @Field({ nullable: true }) @IsOptional() @IsString() @MaxLength(128) nonce?: string;
  @Field(() => ConsentInput, { nullable: true }) @IsOptional() @ValidateNested() @Type(() => ConsentInput) consent?: ConsentInput;
  @Field(() => DeviceInput) @ValidateNested() @Type(() => DeviceInput) device: DeviceInput;
}

@InputType()
export class AppleFullNameInput {
  @Field({ nullable: true }) @IsOptional() @IsString() @MaxLength(100) givenName?: string;
  @Field({ nullable: true }) @IsOptional() @IsString() @MaxLength(100) familyName?: string;
}

@InputType()
export class SignInWithAppleInput {
  @Field() @IsString() identityToken: string;
  /** The un-hashed nonce; the identity token carries its SHA-256. */
  @Field() @IsString() rawNonce: string;
  /** Apple sends the name on the first sign-in only. */
  @Field(() => AppleFullNameInput, { nullable: true }) @IsOptional() @ValidateNested() @Type(() => AppleFullNameInput) fullName?: AppleFullNameInput;
  /** Exchanged for a refresh token so the grant can be revoked on deletion (ACC-17). */
  @Field({ nullable: true }) @IsOptional() @IsString() @MaxLength(512) authorizationCode?: string;
  @Field(() => ConsentInput, { nullable: true }) @IsOptional() @ValidateNested() @Type(() => ConsentInput) consent?: ConsentInput;
  @Field(() => DeviceInput) @ValidateNested() @Type(() => DeviceInput) device: DeviceInput;
}

@InputType()
export class RefreshSessionInput {
  @Field() @IsString() refreshToken: string;
  @Field() @IsUUID() deviceId: string;
}

@ObjectType()
export class EmailOtpChallenge {
  @Field() challengeId: string;
  @Field(() => Date) resendAvailableAt: Date;
}

@ObjectType()
export class AuthUser {
  @Field() id: string;
  @Field(() => String, { nullable: true }) email: string | null;
  @Field(() => String, { nullable: true }) name: string | null;
  @Field(() => MemberStatus) status: MemberStatus;
}

@ObjectType()
export class AuthPayload {
  @Field() accessToken: string;
  @Field() refreshToken: string;
  @Field(() => Date) accessTokenExpiresAt: Date;
  @Field(() => AuthUser) user: AuthUser;
  @Field() isNewUser: boolean;
  @Field() needsConsent: boolean;
}

@ObjectType()
export class MemberSession {
  @Field() id: string;
  @Field() deviceId: string;
  @Field(() => String, { nullable: true }) deviceName: string | null;
  @Field(() => DevicePlatform) platform: DevicePlatform;
  @Field(() => Date) lastUsedAt: Date;
  @Field(() => Date) createdAt: Date;
  @Field() isCurrent: boolean;
}
