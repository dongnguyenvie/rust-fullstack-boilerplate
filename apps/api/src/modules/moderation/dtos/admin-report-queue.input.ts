import { Field, InputType, Int } from '@nestjs/graphql';
import { IsEnum, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import { ReportReason, ReportStatus } from '@modules/safety/safety.constants';
import { MODERATION_RULES } from '../moderation.constants';

@InputType()
export class AdminReportQueueInput {
  @Field(() => ReportStatus, { nullable: true })
  @IsOptional()
  @IsEnum(ReportStatus)
  status?: ReportStatus;

  @Field(() => ReportReason, { nullable: true })
  @IsOptional()
  @IsEnum(ReportReason)
  reason?: ReportReason;

  @Field(() => Int, { nullable: true })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(MODERATION_RULES.pageSizeMax)
  first?: number;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  after?: string;
}
