import { LegalDocumentType, Locale } from '@repo/core';
import { Field, ID, ObjectType } from '@nestjs/graphql';

@ObjectType('LegalDocument')
export class LegalDocumentModel {
  @Field(() => ID) id: string;
  @Field(() => LegalDocumentType) type: LegalDocumentType;
  @Field(() => Locale) locale: Locale;
  @Field() version: string;
  @Field() content: string;
  @Field(() => Date) publishedAt: Date;
}

/** Current version of one document type (the English document sets it; both languages are published together, APP-8). */
@ObjectType()
export class LegalDocumentVersion {
  @Field(() => LegalDocumentType) type: LegalDocumentType;
  @Field(() => String, { nullable: true }) version: string | null;
  @Field(() => Date, { nullable: true }) publishedAt: Date | null;
}
