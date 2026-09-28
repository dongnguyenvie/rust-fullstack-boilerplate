import { Field, Float, InputType } from '@nestjs/graphql';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsEnum,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  MaxLength,
  Validate,
  ValidateNested,
} from 'class-validator';
import { FacebookTokenKind, Gender, Locale } from '@repo/core';
import { CalendarDateScalar } from '@modules/@shared/scalars/time.scalars';
import { IsDateOnly } from '@modules/@shared/validators/is-date-only.validator';
import { DeviceInput } from '@modules/auth/member/member-auth.dto';

/** Partial: each onboarding step saves its own field (PRO-2). Birthday goes through `confirmBirthday`. */
@InputType()
export class UpdateOnboardingInput {
  /** PRO-3; checked in the service so the error carries `INVALID_FIRST_NAME`. */
  @Field({ nullable: true }) @IsOptional() @IsString() @MaxLength(100) firstName?: string;
  @Field(() => Gender, { nullable: true }) @IsOptional() @IsEnum(Gender) gender?: Gender;
  @Field(() => [Gender], { nullable: true })
  @IsOptional()
  @ArrayMinSize(1)
  @ArrayMaxSize(3)
  @ArrayUnique()
  @IsEnum(Gender, { each: true })
  interestedIn?: Gender[];
}

@InputType()
export class ConfirmBirthdayInput {
  @Field(() => CalendarDateScalar) @Validate(IsDateOnly) birthday: string;
}

@InputType()
export class UpdateLocationInput {
  @Field(() => Float) @IsNumber() lat: number;
  @Field(() => Float) @IsNumber() lng: number;
  /** IANA zone of the device (PRO-12). */
  @Field({ nullable: true }) @IsOptional() @IsString() @MaxLength(64) timeZone?: string;
}

@InputType()
export class UpdateLocaleInput {
  @Field(() => Locale) @IsIn(Object.values(Locale)) locale: Locale;
}

@InputType()
export class RequestEmailChangeInput {
  @Field() @IsString() @MaxLength(320) newEmail: string;
  /** Language of the OTP email; defaults to the member's locale. */
  @Field(() => Locale, { nullable: true }) @IsOptional() @IsIn(Object.values(Locale)) locale?: Locale;
}

@InputType()
export class RequestPhoneChangeInput {
  @Field() @IsString() @MaxLength(32) newPhone: string;
  /** ISO code of the picked country; used when `newPhone` has no `+`. */
  @Field({ nullable: true }) @IsOptional() @IsString() @Length(2, 2) country?: string;
  @Field(() => Locale, { nullable: true }) @IsOptional() @IsIn(Object.values(Locale)) locale?: Locale;
}

@InputType()
export class ConfirmEmailChangeInput {
  @Field() @IsString() @Matches(/^\s*\d{6}\s*$/) code: string;
}

@InputType()
export class ConfirmPhoneChangeInput {
  @Field() @IsString() @Matches(/^\s*\d{6}\s*$/) code: string;
}

@InputType()
export class DeleteAccountInput {
  @Field({ nullable: true }) @IsOptional() @IsString() @MaxLength(500) reason?: string;
}

@InputType()
export class RestoreAccountInput {
  /** From `extensions.originalError.restoreToken` of the `ACCOUNT_PENDING_DELETION` sign-in error. */
  @Field() @IsString() @MaxLength(128) restoreToken: string;
  @Field(() => DeviceInput) @ValidateNested() @Type(() => DeviceInput) device: DeviceInput;
}

@InputType()
export class LinkGoogleIdentityInput {
  @Field() @IsString() idToken: string;
}

@InputType()
export class LinkFacebookIdentityInput {
  @Field() @IsString() @MaxLength(4096) token: string;
  @Field(() => FacebookTokenKind) @IsEnum(FacebookTokenKind) kind: FacebookTokenKind;
  @Field({ nullable: true }) @IsOptional() @IsString() @MaxLength(128) nonce?: string;
}

@InputType()
export class LinkAppleIdentityInput {
  @Field() @IsString() identityToken: string;
  @Field() @IsString() rawNonce: string;
  @Field({ nullable: true }) @IsOptional() @IsString() @MaxLength(512) authorizationCode?: string;
}

@InputType()
export class IdentityIdInput {
  @Field() @IsUUID() id: string;
}
