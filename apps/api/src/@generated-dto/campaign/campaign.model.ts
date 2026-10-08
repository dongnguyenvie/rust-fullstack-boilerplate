import { Field } from '@nestjs/graphql';
import { ObjectType } from '@nestjs/graphql';
import { ID } from '@nestjs/graphql';
import { CampaignSegment } from '@modules/notifications/marketing/marketing.constants';
import { CampaignStatus } from '@modules/notifications/marketing/marketing.constants';
import { Int } from '@nestjs/graphql';
import { CampaignDelivery } from '../campaign-delivery/campaign-delivery.model';
import { CampaignCount } from './campaign-count.output';

@ObjectType()
export class Campaign {
  @Field(() => ID, { nullable: false })
  id!: string;

  @Field(() => String, { nullable: false })
  name!: string;

  @Field(() => CampaignSegment, { nullable: false })
  segment!: string;

  @Field(() => CampaignStatus, { defaultValue: 'DRAFT', nullable: false })
  status!: string;

  @Field(() => String, { nullable: false })
  subjectEn!: string;

  @Field(() => String, { nullable: false })
  subjectVi!: string;

  @Field(() => String, { defaultValue: '', nullable: false })
  previewEn!: string;

  @Field(() => String, { defaultValue: '', nullable: false })
  previewVi!: string;

  @Field(() => String, { nullable: false })
  bodyEn!: string;

  @Field(() => String, { nullable: false })
  bodyVi!: string;

  @Field(() => String, { nullable: true })
  ctaLabelEn!: string | null;

  @Field(() => String, { nullable: true })
  ctaLabelVi!: string | null;

  @Field(() => String, { nullable: true })
  ctaUrl!: string | null;

  @Field(() => Date, { nullable: true })
  scheduledAt!: Date | null;

  @Field(() => Date, { nullable: true })
  startedAt!: Date | null;

  @Field(() => Date, { nullable: true })
  finishedAt!: Date | null;

  /**
   * BullMQ job id of the delayed dispatch, so cancel can remove it.
   */
  @Field(() => String, {
    description: 'BullMQ job id of the delayed dispatch, so cancel can remove it.',
    nullable: true,
  })
  dispatchJobId!: string | null;

  @Field(() => Int, { defaultValue: 0, nullable: false })
  recipientCount!: number;

  @Field(() => String, { nullable: true })
  createdById!: string | null;

  @Field(() => Date, { nullable: false })
  createdAt!: Date;

  @Field(() => Date, { nullable: false })
  updatedAt!: Date;

  @Field(() => [CampaignDelivery], { nullable: true })
  deliveries?: Array<CampaignDelivery>;

  @Field(() => CampaignCount, { nullable: false })
  _count?: CampaignCount;
}
