import { Field, ID, InputType, Int, ObjectType } from '@nestjs/graphql';
import { IsEnum, IsOptional, IsString, IsUrl, MaxLength, MinLength } from 'class-validator';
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

@ObjectType()
export class AdminCampaignPage {
  @Field(() => [AdminCampaign]) items: AdminCampaign[];
  @Field(() => String, { nullable: true }) nextCursor: string | null;
}

@ObjectType()
export class CampaignPreview {
  @Field() subject: string;
  @Field() html: string;
}

/** MKT-7: both locales required; the body is plain text. */
@InputType()
export class CampaignInput {
  @Field() @IsString() @MinLength(1) @MaxLength(120) name: string;
  @Field(() => CampaignSegment) @IsEnum(CampaignSegment) segment: CampaignSegment;
  @Field() @IsString() @MinLength(1) @MaxLength(150) subjectEn: string;
  @Field() @IsString() @MinLength(1) @MaxLength(150) subjectVi: string;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() @MaxLength(200) previewEn?: string | null;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() @MaxLength(200) previewVi?: string | null;
  @Field() @IsString() @MinLength(1) @MaxLength(5000) bodyEn: string;
  @Field() @IsString() @MinLength(1) @MaxLength(5000) bodyVi: string;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() @MaxLength(40) ctaLabelEn?: string | null;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() @MaxLength(40) ctaLabelVi?: string | null;
  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true, require_tld: false })
  @MaxLength(500)
  ctaUrl?: string | null;
}
