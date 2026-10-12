import { Field, ObjectType } from '@nestjs/graphql';
import { ConsumableProduct } from '../consumables/consumable.dto';

@ObjectType()
export class ConsumableProductsOutput {
  @Field(() => [ConsumableProduct]) products: ConsumableProduct[];
}
