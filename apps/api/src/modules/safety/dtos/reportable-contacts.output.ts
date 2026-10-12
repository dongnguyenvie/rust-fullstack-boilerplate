import { Field, ObjectType } from '@nestjs/graphql';
import { ReportableContact } from './safety.dto';

@ObjectType()
export class ReportableContactsOutput {
  @Field(() => [ReportableContact])
  contacts: ReportableContact[];
}
