import { Field, ObjectType } from '@nestjs/graphql';
import { MySubscription } from './subscription.dto';

@ObjectType()
export class RestorePurchasesOutput {
  @Field(() => MySubscription) subscription: MySubscription;
}
