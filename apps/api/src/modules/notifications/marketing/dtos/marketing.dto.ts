import { Field, ID, Int, ObjectType } from '@nestjs/graphql';
import { CampaignSegment, CampaignStatus, MarketingConsentSource } from '../marketing.constants';

@ObjectType()
export class MarketingEmailConsent {
  @Field() optIn: boolean;
  @Field(() => Date, { nullable: true }) changedAt: Date | null;
  @Field(() => MarketingConsentSource, { nullable: true }) source: MarketingConsentSource | null;
}

/** MKT-18: counts from the delivery rows. */
@ObjectType()
export class CampaignStats {
  @Field(() => Int) recipients: number;
  @Field(() => Int) queued: number;
  @Field(() => Int) sent: number;
  @Field(() => Int) skipped: number;
  @Field(() => Int) failed: number;
  @Field(() => Int) opened: number;
}

@ObjectType()
export class AdminCampaign {
  @Field(() => ID) id: string;
  @Field() name: string;
  @Field(() => CampaignSegment) segment: CampaignSegment;
  @Field(() => CampaignStatus) status: CampaignStatus;
  @Field() subjectEn: string;
  @Field() subjectVi: string;
  @Field() previewEn: string;
  @Field() previewVi: string;
  @Field() bodyEn: string;
  @Field() bodyVi: string;
  @Field(() => String, { nullable: true }) ctaLabelEn: string | null;
  @Field(() => String, { nullable: true }) ctaLabelVi: string | null;
  @Field(() => String, { nullable: true }) ctaUrl: string | null;
  @Field(() => Date, { nullable: true }) scheduledAt: Date | null;
  @Field(() => Date, { nullable: true }) startedAt: Date | null;
  @Field(() => Date, { nullable: true }) finishedAt: Date | null;
  @Field() createdAt: Date;
  @Field() updatedAt: Date;
  @Field(() => CampaignStats) stats: CampaignStats;
}
