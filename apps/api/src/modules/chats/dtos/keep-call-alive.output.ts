import { Field, ObjectType } from '@nestjs/graphql';

@ObjectType()
export class KeepCallAliveOutput {
  @Field() ok: boolean;
}
