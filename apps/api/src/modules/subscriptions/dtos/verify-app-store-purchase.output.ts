import { Field, ObjectType } from '@nestjs/graphql';
import { MySubscription } from './subscription.dto';

@ObjectType()
export class VerifyAppStorePurchaseOutput {
  @Field(() => MySubscription) subscription: MySubscription;
}
