import { Field, InputType } from '@nestjs/graphql';
import { IsBoolean, IsDate, IsOptional, IsString, IsUrl, Matches, MaxLength } from 'class-validator';
import { Type } from 'class-transformer';
import { SEMVER_PATTERN } from '../app-config.constants';

/** Every field is optional; an omitted field is left as is, an explicit `null` clears it. */
@InputType()
export class AdminUpdateAppConfigInput {
  @Field(() => String, { nullable: true }) @IsOptional() @Matches(SEMVER_PATTERN) minVersionIos?:
    | string
    | null;
  @Field(() => String, { nullable: true }) @IsOptional() @Matches(SEMVER_PATTERN) minVersionAndroid?:
    | string
    | null;
  @Field(() => String, { nullable: true }) @IsOptional() @Matches(SEMVER_PATTERN) latestVersionIos?:
    | string
    | null;
  @Field(() => String, { nullable: true }) @IsOptional() @Matches(SEMVER_PATTERN) latestVersionAndroid?:
    | string
    | null;
  @Field(() => String, { nullable: true }) @IsOptional() @IsUrl() @MaxLength(500) storeUrlIos?: string | null;
  @Field(() => String, { nullable: true }) @IsOptional() @IsUrl() @MaxLength(500) storeUrlAndroid?:
    | string
    | null;
  @Field(() => Boolean, { nullable: true }) @IsOptional() @IsBoolean() maintenanceEnabled?: boolean;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() @MaxLength(1000) maintenanceMessageEn?:
    | string
    | null;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() @MaxLength(1000) maintenanceMessageVi?:
    | string
    | null;
  @Field(() => Date, { nullable: true })
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  maintenanceEndsAt?: Date | null;
}
