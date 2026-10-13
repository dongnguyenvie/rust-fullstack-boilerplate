import { Field, ObjectType } from '@nestjs/graphql';
import { Balances } from './consumable.dto';

@ObjectType()
export class MyBalancesOutput {
  @Field(() => Balances) balances: Balances;
}
