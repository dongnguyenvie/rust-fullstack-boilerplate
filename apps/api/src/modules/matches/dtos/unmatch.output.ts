import { Field, ObjectType } from '@nestjs/graphql';

@ObjectType()
export class UnmatchOutput {
  @Field() ok: boolean;
}
