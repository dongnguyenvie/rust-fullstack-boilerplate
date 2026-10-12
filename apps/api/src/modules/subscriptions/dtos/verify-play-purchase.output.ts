import { Field, ObjectType } from '@nestjs/graphql';
import { MySubscription } from './subscription.dto';

@ObjectType()
export class VerifyPlayPurchaseOutput {
  @Field(() => MySubscription) subscription: MySubscription;
}
