import { Field, ID, InputType, Int, ObjectType } from '@nestjs/graphql';
import { DevicePlatform } from '@repo/core';
import { IsBoolean, IsEmail, IsEnum, IsIn, IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';
import { CursorPaginationInput } from '@modules/@shared/dtos/cursor-pagination.input';
import { SupportCategory, SupportRequestStatus, SUPPORT_MESSAGE_MAX, SUPPORT_NOTE_MAX } from '../support.constants';

@InputType()
export class SubmitSupportRequestInput {
  @Field(() => SupportCategory) @IsEnum(SupportCategory) category: SupportCategory;
  @Field() @IsString() @MinLength(1) @MaxLength(SUPPORT_MESSAGE_MAX) message: string;
  /** Required when not signed in. */
  @Field(() => String, { nullable: true }) @IsOptional() @IsEmail() @MaxLength(320) email?: string;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() @MaxLength(32) appVersion?: string;
  @Field(() => DevicePlatform, { nullable: true }) @IsOptional() @IsEnum(DevicePlatform) platform?: DevicePlatform;
  @Field(() => String, { nullable: true }) @IsOptional() @IsIn(['en', 'vi']) locale?: 'en' | 'vi';
  /** APP-20b: a confirmed `SUPPORT_SCREENSHOT` upload of the signed-in member. */
  @Field(() => ID, { nullable: true }) @IsOptional() @IsUUID() attachmentFileId?: string;
}

@InputType()
export class SupportRequestsFilterInput extends CursorPaginationInput {
  @Field(() => SupportRequestStatus, { nullable: true }) @IsOptional() @IsEnum(SupportRequestStatus) status?: SupportRequestStatus;
  @Field(() => SupportCategory, { nullable: true }) @IsOptional() @IsEnum(SupportCategory) category?: SupportCategory;
}

@InputType()
export class CloseSupportRequestInput {
  @Field(() => ID) @IsUUID() id: string;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() @MaxLength(SUPPORT_NOTE_MAX) note?: string;
  /** Email the note to the requester in their language. Needs a note. */
  @Field(() => Boolean, { nullable: true }) @IsOptional() @IsBoolean() replyToMember?: boolean;
}

@ObjectType('SupportRequest')
export class SupportRequestModel {
  @Field(() => ID) id: string;
  @Field(() => String, { nullable: true }) userId: string | null;
  @Field(() => String, { nullable: true }) email: string | null;
  /** Admin list only: the signed-in requester's account email and first name. */
  @Field(() => String, { nullable: true }) accountEmail: string | null;
  @Field(() => String, { nullable: true }) memberFirstName: string | null;
  @Field(() => SupportCategory) category: SupportCategory;
  @Field() message: string;
  @Field(() => String, { nullable: true }) appVersion: string | null;
  @Field(() => String, { nullable: true }) platform: string | null;
  @Field(() => String, { nullable: true }) locale: string | null;
  @Field(() => SupportRequestStatus) status: SupportRequestStatus;
  @Field(() => String, { nullable: true }) adminNote: string | null;
  /** APP-20b: signed read URL of the screenshot (10 min), or null. */
  @Field(() => String, { nullable: true }) attachmentUrl: string | null;
  @Field(() => Date, { nullable: true }) closedAt: Date | null;
  @Field(() => Date) createdAt: Date;
}

@ObjectType()
export class SupportRequestConnection {
  @Field(() => [SupportRequestModel]) nodes: SupportRequestModel[];
  @Field(() => String, { nullable: true }) endCursor: string | null;
  @Field() hasNextPage: boolean;
  @Field(() => Int) totalCount: number;
}
