import { Field } from '@nestjs/graphql';
import { ObjectType } from '@nestjs/graphql';
import { ID } from '@nestjs/graphql';
import { Campaign } from '../campaign/campaign.model';

@ObjectType()
export class CampaignDelivery {
  @Field(() => ID, { nullable: false })
  id!: string;

  @Field(() => String, { nullable: false })
  campaignId!: string;

  @Field(() => String, { nullable: false })
  userId!: string;

  @Field(() => String, { defaultValue: 'en', nullable: false })
  locale!: string;

  /**
   * QUEUED | SENT | SKIPPED | FAILED
   */
  @Field(() => String, {
    defaultValue: 'QUEUED',
    description: 'QUEUED | SENT | SKIPPED | FAILED',
    nullable: false,
  })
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
