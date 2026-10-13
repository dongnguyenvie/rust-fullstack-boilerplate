import { Field, ObjectType } from '@nestjs/graphql';
import { Balances } from './consumable.dto';

@ObjectType()
export class VerifyAppStoreConsumableOutput {
  @Field(() => Balances) balances: Balances;
}
