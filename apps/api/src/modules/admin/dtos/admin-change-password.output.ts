import { Field, ObjectType } from '@nestjs/graphql';

@ObjectType()
export class AdminChangePasswordOutput {
  @Field()
  ok: boolean;
}
