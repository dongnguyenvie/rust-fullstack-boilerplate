import { Field, ObjectType } from '@nestjs/graphql';

@ObjectType()
export class DeletePhotoOutput {
  @Field()
  ok: boolean;
}
