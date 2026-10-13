import { Field, InputType, Int } from '@nestjs/graphql';
import { SUPPORT_SCREENSHOT_MAX_BYTES } from '@repo/core';
import { IsIn, IsInt, IsString, Length, Max, Min } from 'class-validator';
import { PHOTO_TYPES } from '@modules/files/dtos/files.dto';

/** APP-20b: always a private `SUPPORT_SCREENSHOT` of the signed-in member. */
@InputType()
export class CreateSupportScreenshotUploadInput {
  @Field() @IsString() @Length(1, 255) filename: string;
  @Field() @IsIn(PHOTO_TYPES) contentType: string;
  @Field(() => Int) @IsInt() @Min(1) @Max(SUPPORT_SCREENSHOT_MAX_BYTES) fileSize: number;
}
