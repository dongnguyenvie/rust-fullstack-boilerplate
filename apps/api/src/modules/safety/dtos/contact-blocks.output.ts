import { Field, ObjectType } from '@nestjs/graphql';
import { ContactBlockSummary } from './safety.dto';

@ObjectType()
export class ContactBlocksOutput {
  @Field(() => ContactBlockSummary)
  summary: ContactBlockSummary;
}
