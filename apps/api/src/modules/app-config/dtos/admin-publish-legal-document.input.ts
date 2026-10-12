import { LegalDocumentType, Locale } from '@repo/core';
import { Field, InputType } from '@nestjs/graphql';
import { IsEnum, IsString, Matches, MaxLength, MinLength } from 'class-validator';

@InputType()
export class AdminPublishLegalDocumentInput {
  @Field(() => LegalDocumentType) @IsEnum(LegalDocumentType) type: LegalDocumentType;
  @Field(() => Locale) @IsEnum(Locale) locale: Locale;
  /** e.g. `2026-11-01`. */
  @Field() @IsString() @Matches(/^[A-Za-z0-9._-]{1,32}$/) version: string;
  @Field() @IsString() @MinLength(1) @MaxLength(200_000) content: string;
}
