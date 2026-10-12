import { LegalDocumentType, Locale } from '@repo/core';
import { Field, InputType } from '@nestjs/graphql';
import { IsEnum, IsOptional } from 'class-validator';

@InputType()
export class LegalDocumentInput {
  @Field(() => LegalDocumentType) @IsEnum(LegalDocumentType) type: LegalDocumentType;
  @Field(() => Locale, { defaultValue: Locale.EN }) @IsOptional() @IsEnum(Locale) locale: Locale;
}
