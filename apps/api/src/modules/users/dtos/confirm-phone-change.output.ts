import { Field, ObjectType } from '@nestjs/graphql';

@ObjectType()
export class ConfirmPhoneChangeOutput {
  @Field(() => String) phone: string;
}
