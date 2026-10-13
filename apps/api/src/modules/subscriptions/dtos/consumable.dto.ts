import { Field, Int, ObjectType } from '@nestjs/graphql';
import { ConsumableKind } from '@repo/core';

/** SUB-42: one pack of the store catalog; the localised price comes from the store by `productId`. */
@ObjectType()
export class ConsumableProduct {
  @Field() productId: string;
  @Field(() => ConsumableKind) kind: ConsumableKind;
  @Field(() => Int) quantity: number;
}

/** SUB-43: purchased credits left. */
@ObjectType()
export class Balances {
  @Field(() => Int) superLikes: number;
  @Field(() => Int) boosts: number;
}
