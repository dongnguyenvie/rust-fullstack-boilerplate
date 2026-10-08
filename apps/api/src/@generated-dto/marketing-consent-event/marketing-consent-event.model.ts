import { Field } from '@nestjs/graphql';
import { ObjectType } from '@nestjs/graphql';
import { ID } from '@nestjs/graphql';
import { MarketingConsentSource } from '@modules/notifications/marketing/marketing.constants';

@ObjectType()
export class MarketingConsentEvent {
  @Field(() => ID, { nullable: false })
  id!: string;

  @Field(() => String, { nullable: false })
  userId!: string;

  @Field(() => Boolean, { nullable: false })
  optIn!: boolean;

  @Field(() => MarketingConsentSource, { nullable: false })
  source!: string;

  @Field(() => String, { nullable: true })
  ip!: string | null;

  @Field(() => String, { nullable: true })
  userAgent!: string | null;

  @Field(() => Date, { nullable: false })
  createdAt!: Date;
}
