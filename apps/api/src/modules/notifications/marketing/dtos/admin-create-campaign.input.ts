import { Field, InputType } from '@nestjs/graphql';
import { IsEnum, IsOptional, IsString, IsUrl, MaxLength, MinLength } from 'class-validator';
import { CampaignSegment } from '@repo/core';

/** MKT-7: both locales required; the body is plain text. */
@InputType()
export class AdminCreateCampaignInput {
  @Field() @IsString() @MinLength(1) @MaxLength(120) name: string;
  @Field(() => CampaignSegment) @IsEnum(CampaignSegment) segment: CampaignSegment;
  @Field() @IsString() @MinLength(1) @MaxLength(150) subjectEn: string;
  @Field() @IsString() @MinLength(1) @MaxLength(150) subjectVi: string;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() @MaxLength(200) previewEn?:
    | string
    | null;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() @MaxLength(200) previewVi?:
    | string
    | null;
  @Field() @IsString() @MinLength(1) @MaxLength(5000) bodyEn: string;
  @Field() @IsString() @MinLength(1) @MaxLength(5000) bodyVi: string;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() @MaxLength(40) ctaLabelEn?:
    | string
    | null;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() @MaxLength(40) ctaLabelVi?:
    | string
    | null;
  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true, require_tld: false })
  @MaxLength(500)
  ctaUrl?: string | null;
}
