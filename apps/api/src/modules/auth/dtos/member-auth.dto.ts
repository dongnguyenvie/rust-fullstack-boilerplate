import { Field, InputType, ObjectType } from '@nestjs/graphql';
import { IsEnum, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { DevicePlatform, MemberStatus } from '@repo/core';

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

@ObjectType()
export class PhoneCountry {
  @Field() code: string;
  /** Calling code without `+`, e.g. `84`. */
  @Field() dialCode: string;
}

@InputType()
export class AppleFullNameInput {
  @Field({ nullable: true }) @IsOptional() @IsString() @MaxLength(100) givenName?: string;
  @Field({ nullable: true }) @IsOptional() @IsString() @MaxLength(100) familyName?: string;
}

@ObjectType()
export class OtpChallenge {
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
