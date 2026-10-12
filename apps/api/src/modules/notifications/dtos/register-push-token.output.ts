import { Field, ObjectType } from '@nestjs/graphql';

@ObjectType()
export class RegisterPushTokenOutput {
  @Field() ok: boolean;
}
