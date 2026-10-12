import { Field, ObjectType } from '@nestjs/graphql';

@ObjectType()
export class AdminRemoveBanEntryOutput {
  @Field()
  ok: boolean;
}
