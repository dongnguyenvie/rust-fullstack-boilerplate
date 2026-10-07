import { Field, ObjectType } from '@nestjs/graphql';

@ObjectType()
export class RevokeSessionOutput {
  @Field() ok: boolean;
}
