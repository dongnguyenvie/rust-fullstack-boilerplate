import { Field, ObjectType } from '@nestjs/graphql';
import { LegalDocumentModel } from './legal-document.dto';

@ObjectType()
export class LegalDocumentOutput {
  @Field(() => LegalDocumentModel, { nullable: true }) document: LegalDocumentModel | null;
}
