import { Field, ObjectType } from '@nestjs/graphql';

@ObjectType()
export class AdminReleaseQueueItemOutput {
  @Field()
  ok: boolean;
}
