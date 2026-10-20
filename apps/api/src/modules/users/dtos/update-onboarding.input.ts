import { Field, InputType } from '@nestjs/graphql';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsEnum,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { Gender } from '@repo/core';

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
