import { Field, ID, InputType } from '@nestjs/graphql';
import { Transform } from 'class-transformer';
import { DevicePlatform, EMAIL_MAX_LENGTH, SUPPORT_MESSAGE, SupportCategory } from '@repo/core';
import { IsEmail, IsEnum, IsIn, IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';

@InputType()
export class SubmitSupportRequestInput {
  @Field(() => SupportCategory) @IsEnum(SupportCategory) category: SupportCategory;
  /** APP-15: the length is checked after trimming, as the message is stored. */
  @Field()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(SUPPORT_MESSAGE.min)
  @MaxLength(SUPPORT_MESSAGE.max)
  message: string;
  /** Required when not signed in. */
  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsEmail()
  @MaxLength(EMAIL_MAX_LENGTH)
  email?: string;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() @MaxLength(32) appVersion?: string;
  @Field(() => DevicePlatform, { nullable: true })
  @IsOptional()
  @IsEnum(DevicePlatform)
  platform?: DevicePlatform;
  @Field(() => String, { nullable: true }) @IsOptional() @IsIn(['en', 'vi']) locale?: 'en' | 'vi';
  /** APP-20b: a confirmed `SUPPORT_SCREENSHOT` upload of the signed-in member. */
  @Field(() => ID, { nullable: true }) @IsOptional() @IsUUID() attachmentFileId?: string;
}
