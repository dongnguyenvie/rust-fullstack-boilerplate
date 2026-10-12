import { Field, ObjectType } from '@nestjs/graphql';
import { ContactBlockSummary } from './safety.dto';

@ObjectType()
export class SyncContactBlocksOutput {
  @Field(() => ContactBlockSummary)
  summary: ContactBlockSummary;
}
