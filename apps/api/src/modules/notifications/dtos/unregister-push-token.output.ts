import { Field, ObjectType } from '@nestjs/graphql';

@ObjectType()
export class UnregisterPushTokenOutput {
  @Field() ok: boolean;
}
