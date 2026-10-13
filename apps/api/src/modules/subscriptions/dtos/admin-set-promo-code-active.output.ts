import { Field, ObjectType } from '@nestjs/graphql';
import { PromoCodeModel } from './promo-code.dto';

@ObjectType()
export class AdminSetPromoCodeActiveOutput {
  @Field(() => PromoCodeModel) promoCode: PromoCodeModel;
}
