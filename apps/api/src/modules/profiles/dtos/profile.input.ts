import { Field, InputType, Int } from '@nestjs/graphql';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { Gender, LookingFor, PROFILE_LIMITS } from '@repo/core';

/**
 * Partial update: omitted fields stay as they are, `null` or an empty string
 * clears one. Lengths, height and interest keys are checked in the service so
 * the error carries the domain code; the decorators only bound the payload.
 */
@InputType()
export class UpdateProfileInput {
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() @MaxLength(2000) bio?: string | null;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() @MaxLength(500) jobTitle?: string | null;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() @MaxLength(500) company?: string | null;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() @MaxLength(500) school?: string | null;
  @Field(() => Int, { nullable: true }) @IsOptional() @IsInt() heightCm?: number | null;
  @Field(() => LookingFor, { nullable: true }) @IsOptional() @IsEnum(LookingFor) lookingFor?: LookingFor | null;
  @Field(() => [String], { nullable: true })
  @IsOptional()
  @ArrayMaxSize(PROFILE_LIMITS.interestsMax * 4)
  @IsString({ each: true })
  @MaxLength(64, { each: true })
  interests?: string[] | null;
  @Field({ nullable: true }) @IsOptional() @IsBoolean() showGender?: boolean;
}

/** Partial update of PRO-50..53; ranges are checked in the service (`INVALID_AGE_RANGE`, `INVALID_DISTANCE`). */
@InputType()
export class UpdateDiscoverySettingsInput {
  @Field(() => Int, { nullable: true }) @IsOptional() @IsInt() maxDistanceKm?: number;
  @Field(() => Int, { nullable: true }) @IsOptional() @IsInt() ageMin?: number;
  @Field(() => Int, { nullable: true }) @IsOptional() @IsInt() ageMax?: number;
  @Field(() => [Gender], { nullable: true })
  @IsOptional()
  @ArrayMinSize(1)
  @ArrayMaxSize(3)
  @ArrayUnique()
  @IsEnum(Gender, { each: true })
  showGenders?: Gender[];
  @Field({ nullable: true }) @IsOptional() @IsBoolean() widenWhenEmpty?: boolean;
}

