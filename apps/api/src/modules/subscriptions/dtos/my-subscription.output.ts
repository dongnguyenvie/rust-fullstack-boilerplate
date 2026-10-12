import { Field, ObjectType } from '@nestjs/graphql';
import { MySubscription } from './subscription.dto';

@ObjectType()
export class MySubscriptionOutput {
  @Field(() => MySubscription) subscription: MySubscription;
}
