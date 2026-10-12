import { Field, ObjectType } from '@nestjs/graphql';
import { MySubscription } from './subscription.dto';

@ObjectType()
export class RedeemPromoCodeOutput {
  @Field(() => MySubscription) subscription: MySubscription;
}
