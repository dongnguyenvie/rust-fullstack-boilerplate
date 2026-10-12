import { Field, ObjectType } from '@nestjs/graphql';
import { LegalDocumentModel } from './legal-document.dto';

@ObjectType()
export class AdminPublishLegalDocumentOutput {
  @Field(() => LegalDocumentModel) document: LegalDocumentModel;
}
