import { Field, ObjectType } from '@nestjs/graphql';
import { Balances } from '../consumables/consumable.dto';

@ObjectType()
export class VerifyAppStoreConsumableOutput {
  @Field(() => Balances) balances: Balances;
}
