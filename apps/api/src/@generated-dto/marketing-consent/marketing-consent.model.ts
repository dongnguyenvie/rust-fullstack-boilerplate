import { Field } from '@nestjs/graphql';
import { ObjectType } from '@nestjs/graphql';
import { ID } from '@nestjs/graphql';
import { MarketingConsentSource } from '@modules/notifications/marketing/marketing.constants';

@ObjectType()
export class MarketingConsent {
  @Field(() => ID, { nullable: false })
  userId!: string;

  @Field(() => Boolean, { defaultValue: false, nullable: false })
  optIn!: boolean;

  @Field(() => MarketingConsentSource, { nullable: false })
  source!: string;

  @Field(() => Date, { nullable: false })
  changedAt!: Date;

  @Field(() => Date, { nullable: false })
  createdAt!: Date;
}
