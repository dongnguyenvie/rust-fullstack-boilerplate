import { Field, InputType, Int } from '@nestjs/graphql';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
} from 'class-validator';
import { Gender } from '@repo/core';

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
