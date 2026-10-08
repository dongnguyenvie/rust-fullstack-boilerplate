import { LegalDocumentType } from '@repo/core';
import { Field, ID, InputType, ObjectType } from '@nestjs/graphql';
import { IsEnum, IsString, Matches, MaxLength, MinLength } from 'class-validator';
import { LegalLocale } from '../app-config.constants';


@ObjectType('LegalDocument')
export class LegalDocumentModel {
  @Field(() => ID) id: string;
  @Field(() => LegalDocumentType) type: LegalDocumentType;
  @Field(() => LegalLocale) locale: LegalLocale;
  @Field() version: string;
  @Field() content: string;
  @Field(() => Date) publishedAt: Date;
}

/** Current version of one document type (the English document sets it; both languages are published together, APP-8). */
@ObjectType()
export class LegalDocumentVersionOutput {
  @Field(() => LegalDocumentType) type: LegalDocumentType;
  @Field(() => String, { nullable: true }) version: string | null;
  @Field(() => Date, { nullable: true }) publishedAt: Date | null;
}

@InputType()
export class PublishLegalDocumentInput {
  @Field(() => LegalDocumentType) @IsEnum(LegalDocumentType) type: LegalDocumentType;
  @Field(() => LegalLocale) @IsEnum(LegalLocale) locale: LegalLocale;
  /** e.g. `2026-11-01`. */
  @Field() @IsString() @Matches(/^[A-Za-z0-9._-]{1,32}$/) version: string;
  @Field() @IsString() @MinLength(1) @MaxLength(200_000) content: string;
}
