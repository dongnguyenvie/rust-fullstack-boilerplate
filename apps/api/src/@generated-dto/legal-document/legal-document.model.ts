import { Field } from '@nestjs/graphql';
import { ObjectType } from '@nestjs/graphql';
import { ID } from '@nestjs/graphql';
import { LegalDocumentType } from '@repo/core';
import { Locale } from '@repo/core';

@ObjectType()
export class LegalDocument {
  @Field(() => ID, { nullable: false })
  id!: string;

  @Field(() => LegalDocumentType, { nullable: false })
  type!: string;

  @Field(() => Locale, { nullable: false })
  locale!: string;

  @Field(() => String, { nullable: false })
  version!: string;

  /**
   * Markdown.
   */
  @Field(() => String, { description: 'Markdown.', nullable: false })
  content!: string;

  @Field(() => String, { nullable: true })
  publishedById!: string | null;

  @Field(() => Date, { nullable: false })
  publishedAt!: Date;

  @Field(() => Date, { nullable: false })
  createdAt!: Date;
}
