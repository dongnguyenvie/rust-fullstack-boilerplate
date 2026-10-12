import { Field, ObjectType } from '@nestjs/graphql';
import { SubscriptionProduct } from './subscription.dto';

@ObjectType()
export class SubscriptionProductsOutput {
  @Field(() => [SubscriptionProduct]) products: SubscriptionProduct[];
}
