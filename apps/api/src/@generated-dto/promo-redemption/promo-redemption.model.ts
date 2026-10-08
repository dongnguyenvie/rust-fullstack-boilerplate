import { Field } from '@nestjs/graphql';
import { ObjectType } from '@nestjs/graphql';
import { ID } from '@nestjs/graphql';
import { PromoCode } from '../promo-code/promo-code.model';

@ObjectType()
export class PromoRedemption {
  @Field(() => ID, { nullable: false })
  id!: string;

  @Field(() => String, { nullable: false })
  promoCodeId!: string;

  @Field(() => String, { nullable: false })
  userId!: string;

  @Field(() => String, { nullable: false })
  entitlementId!: string;

  @Field(() => Date, { nullable: false })
  redeemedAt!: Date;

  @Field(() => Date, { nullable: false })
  createdAt!: Date;

  @Field(() => PromoCode, { nullable: false })
  promoCode?: PromoCode;
}
