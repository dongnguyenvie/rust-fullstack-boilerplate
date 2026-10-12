import { Field, ObjectType } from '@nestjs/graphql';

@ObjectType()
export class AcknowledgeModerationNoticeOutput {
  @Field()
  ok: boolean;
}
