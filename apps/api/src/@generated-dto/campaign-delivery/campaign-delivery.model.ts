import { Field } from '@nestjs/graphql';
import { ObjectType } from '@nestjs/graphql';
import { ID } from '@nestjs/graphql';
import { Locale } from '@repo/core';
import { CampaignDeliveryStatus } from '@modules/notifications/marketing/marketing.constants';
import { Campaign } from '../campaign/campaign.model';

@ObjectType()
export class CampaignDelivery {
  @Field(() => ID, { nullable: false })
  id!: string;

  @Field(() => String, { nullable: false })
  campaignId!: string;

  @Field(() => String, { nullable: false })
  userId!: string;

  @Field(() => Locale, { defaultValue: 'en', nullable: false })
  locale!: string;

  @Field(() => CampaignDeliveryStatus, { defaultValue: 'QUEUED', nullable: false })
  status!: string;

  @Field(() => String, { nullable: true })
  messageId!: string | null;

  @Field(() => Date, { nullable: true })
  sentAt!: Date | null;

  @Field(() => Date, { nullable: true })
  openedAt!: Date | null;

  @Field(() => Date, { nullable: false })
  createdAt!: Date;

  @Field(() => Campaign, { nullable: false })
  campaign?: Campaign;
}
