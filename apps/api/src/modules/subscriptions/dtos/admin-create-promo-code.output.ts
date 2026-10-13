import { Field, ObjectType } from '@nestjs/graphql';
import { PromoCodeModel } from './promo-code.dto';

@ObjectType()
export class AdminCreatePromoCodeOutput {
  @Field(() => PromoCodeModel) promoCode: PromoCodeModel;
}
