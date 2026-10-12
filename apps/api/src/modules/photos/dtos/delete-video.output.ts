import { Field, ObjectType } from '@nestjs/graphql';

@ObjectType()
export class DeleteVideoOutput {
  @Field()
  ok: boolean;
}
