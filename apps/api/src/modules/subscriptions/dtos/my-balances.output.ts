import { Field, ObjectType } from '@nestjs/graphql';
import { Balances } from '../consumables/consumable.dto';

@ObjectType()
export class MyBalancesOutput {
  @Field(() => Balances) balances: Balances;
}
