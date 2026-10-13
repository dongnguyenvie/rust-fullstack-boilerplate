import { Field, ObjectType } from '@nestjs/graphql';
import { Balances } from './consumable.dto';

@ObjectType()
export class VerifyPlayConsumableOutput {
  @Field(() => Balances) balances: Balances;
}
