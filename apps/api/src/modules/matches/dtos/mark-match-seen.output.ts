import { Field, ObjectType } from '@nestjs/graphql';

@ObjectType()
export class MarkMatchSeenOutput {
  @Field() ok: boolean;
}
