import { Field, InputType, Int } from '@nestjs/graphql';
import { Type } from 'class-transformer';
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
  ValidateNested,
} from 'class-validator';
import {
  Smoking,
  Drinking,
  Workout,
  Pets,
  Diet,
  Zodiac,
  Religion,
  Gender,
  LookingFor,
  PROFILE_LIMITS,
  PROMPT_LIMITS,
} from '@repo/core';

/** PRO-141: lengths, keys and contact info are checked in the service (`INVALID_PROMPT`, `INVALID_PROFILE_FIELD`). */
@InputType()
export class ProfilePromptInput {
  @Field() @IsString() @MaxLength(64) key: string;
  @Field() @IsString() @MaxLength(1000) answer: string;
}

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
  /** DIS-82 */
  @Field({ nullable: true }) @IsOptional() @IsBoolean() showRecentlyActive?: boolean;
  /** DIS-85: turning either on needs `HIDE_AGE_DISTANCE` (`ENTITLEMENT_REQUIRED`). */
  @Field({ nullable: true }) @IsOptional() @IsBoolean() hideAge?: boolean;
  @Field({ nullable: true }) @IsOptional() @IsBoolean() hideDistance?: boolean;
  /** DIS-90: turning it on needs `INCOGNITO` (`ENTITLEMENT_REQUIRED`). */
  @Field({ nullable: true }) @IsOptional() @IsBoolean() incognito?: boolean;
  /** PRO-83: lifestyle; `null` clears (prefer not to say). */
  @Field(() => Smoking, { nullable: true }) @IsOptional() @IsEnum(Smoking) smoking?: Smoking | null;
  @Field(() => Drinking, { nullable: true }) @IsOptional() @IsEnum(Drinking) drinking?: Drinking | null;
  @Field(() => Workout, { nullable: true }) @IsOptional() @IsEnum(Workout) workout?: Workout | null;
  @Field(() => Pets, { nullable: true }) @IsOptional() @IsEnum(Pets) pets?: Pets | null;
  @Field(() => Diet, { nullable: true }) @IsOptional() @IsEnum(Diet) diet?: Diet | null;
  @Field(() => Zodiac, { nullable: true }) @IsOptional() @IsEnum(Zodiac) zodiac?: Zodiac | null;
  @Field(() => Religion, { nullable: true }) @IsOptional() @IsEnum(Religion) religion?: Religion | null;
  /** PRO-142: replaces the whole list in this order; `[]` or `null` clears. */
  @Field(() => [ProfilePromptInput], { nullable: true })
  @IsOptional()
  @ArrayMaxSize(PROMPT_LIMITS.answersMax * 2)
  @ValidateNested({ each: true })
  @Type(() => ProfilePromptInput)
  prompts?: ProfilePromptInput[] | null;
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

