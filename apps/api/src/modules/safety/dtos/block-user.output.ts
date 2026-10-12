import { Field, ObjectType } from '@nestjs/graphql';

/** SAF-1..7: true also when already blocked. */
@ObjectType()
export class BlockUserOutput {
  @Field()
  ok: boolean;
}
