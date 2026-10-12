import { Field, ObjectType } from '@nestjs/graphql';
import { PromoCodeModel } from '../promo/promo-code.dto';

@ObjectType()
export class AdminPromoCodesOutput {
  @Field(() => [PromoCodeModel]) promoCodes: PromoCodeModel[];
}
