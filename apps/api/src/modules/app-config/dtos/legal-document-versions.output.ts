import { Field, ObjectType } from '@nestjs/graphql';
import { LegalDocumentVersion } from './legal-document.dto';

@ObjectType()
export class LegalDocumentVersionsOutput {
  @Field(() => [LegalDocumentVersion]) versions: LegalDocumentVersion[];
}
