import { Field, InputType, ObjectType } from '@nestjs/graphql';
import { IsBoolean, IsDate, IsOptional, IsString, IsUrl, Matches, MaxLength } from 'class-validator';
import { Type } from 'class-transformer';

/** `major.minor.patch`; builds are ignored when comparing (APP-24). */
export const SEMVER_PATTERN = /^\d+\.\d+\.\d+$/;

@ObjectType()
export class MaintenanceOutput {
  @Field() enabled: boolean;
  @Field(() => String, { nullable: true }) messageEn: string | null;
  @Field(() => String, { nullable: true }) messageVi: string | null;
  @Field(() => Date, { nullable: true }) endsAt: Date | null;
}

@ObjectType()
export class AppStatusOutput {
  /** The client is below the minimum version: block everything with an update screen (APP-22). */
  @Field() forceUpdate: boolean;
  /** Below the latest version but still supported: dismissible banner (APP-23). */
  @Field() softUpdate: boolean;
  @Field(() => MaintenanceOutput) maintenance: MaintenanceOutput;
  @Field(() => String, { nullable: true }) storeUrl: string | null;
}

@ObjectType()
export class AppConfigOutput {
  @Field(() => String, { nullable: true }) minVersionIos: string | null;
  @Field(() => String, { nullable: true }) minVersionAndroid: string | null;
  @Field(() => String, { nullable: true }) latestVersionIos: string | null;
  @Field(() => String, { nullable: true }) latestVersionAndroid: string | null;
  @Field(() => String, { nullable: true }) storeUrlIos: string | null;
  @Field(() => String, { nullable: true }) storeUrlAndroid: string | null;
  @Field(() => MaintenanceOutput) maintenance: MaintenanceOutput;
  @Field(() => Date) updatedAt: Date;
}

/** Every field is optional; an omitted field is left as is, an explicit `null` clears it. */
@InputType()
export class UpdateAppConfigInput {
  @Field(() => String, { nullable: true }) @IsOptional() @Matches(SEMVER_PATTERN) minVersionIos?: string | null;
  @Field(() => String, { nullable: true }) @IsOptional() @Matches(SEMVER_PATTERN) minVersionAndroid?: string | null;
  @Field(() => String, { nullable: true }) @IsOptional() @Matches(SEMVER_PATTERN) latestVersionIos?: string | null;
  @Field(() => String, { nullable: true }) @IsOptional() @Matches(SEMVER_PATTERN) latestVersionAndroid?: string | null;
  @Field(() => String, { nullable: true }) @IsOptional() @IsUrl() @MaxLength(500) storeUrlIos?: string | null;
  @Field(() => String, { nullable: true }) @IsOptional() @IsUrl() @MaxLength(500) storeUrlAndroid?: string | null;
  @Field(() => Boolean, { nullable: true }) @IsOptional() @IsBoolean() maintenanceEnabled?: boolean;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() @MaxLength(1000) maintenanceMessageEn?: string | null;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() @MaxLength(1000) maintenanceMessageVi?: string | null;
  @Field(() => Date, { nullable: true }) @IsOptional() @Type(() => Date) @IsDate() maintenanceEndsAt?: Date | null;
}
