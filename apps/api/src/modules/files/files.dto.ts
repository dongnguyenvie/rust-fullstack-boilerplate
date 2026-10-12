import { Field, InputType, Int, ObjectType } from '@nestjs/graphql';
import { FileFeatureType, FileStatus } from '@repo/core';
import {
  IsBoolean,
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  Max,
  Min,
} from 'class-validator';
import { createDataOutput } from '../@shared/dtos/data-output.factory';

export const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/heic'];
export const ATTACHMENT_TYPES = [
  ...PHOTO_TYPES,
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
];

@InputType()
export class CreatePresignedUploadInput {
  @Field()
  @IsString()
  @Length(1, 255)
  filename: string;

  @Field({ nullable: true })
  @IsOptional()
  @Matches(/^[a-zA-Z0-9/_-]{1,100}$/)
  folder?: string;

  @Field()
  @IsIn(ATTACHMENT_TYPES)
  contentType: string;

  @Field(() => Int)
  @IsInt()
  @Min(1)
  @Max(20 * 1024 * 1024)
  fileSize: number;

  @Field(() => FileFeatureType)
  @IsEnum(FileFeatureType)
  featureType: FileFeatureType;

  @Field(() => Boolean, { defaultValue: false })
  @IsOptional()
  @IsBoolean()
  isPublic?: boolean;

  @Field(() => Int, { nullable: true })
  @IsOptional()
  @IsInt()
  @Min(60)
  @Max(3600)
  expiresIn?: number;
}

@InputType()
export class FileIdInput {
  @Field()
  @IsUUID()
  id: string;
}

@ObjectType('File')
export class FileModel {
  @Field() id: string;
  @Field() key: string;
  @Field() bucket: string;
  @Field() originalName: string;
  @Field() contentType: string;
  @Field(() => Int) size: number;
  @Field(() => FileFeatureType) featureType: FileFeatureType;
  @Field() isPublic: boolean;
  @Field(() => FileStatus) status: FileStatus;
  @Field(() => String, { nullable: true }) url?: string;
  @Field(() => String, { nullable: true }) etag?: string | null;
}

// `{ data }` wrappers kept only for the support screenshot ops until NOL-123 moves them to named fields.
export const FileDataOutput = createDataOutput(FileModel, 'FileDataOutput');

@ObjectType('PresignedUpload')
export class PresignedUploadModel {
  @Field(() => FileModel) file: FileModel;
  @Field() uploadUrl: string;
  @Field(() => Int) expiresIn: number;
  @Field(() => Date) expiresAt: Date;
}
export const PresignedUploadDataOutput = createDataOutput(PresignedUploadModel, 'PresignedUploadDataOutput');
