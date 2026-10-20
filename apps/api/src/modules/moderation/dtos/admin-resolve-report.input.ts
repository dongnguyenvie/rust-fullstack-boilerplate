import { Field, ID, InputType } from '@nestjs/graphql';
import { Type } from 'class-transformer';
import { IsEnum, IsOptional, IsString, IsUUID, MaxLength, MinLength, ValidateNested } from 'class-validator';
import { MODERATION_RULES } from '../moderation.constants';
import { SanctionInput } from './moderation.dto';
import { DismissReason, ReportDecision } from '@repo/core';

@InputType()
export class AdminResolveReportInput {
  @Field(() => ID) @IsUUID() reportId: string;
  @Field(() => ReportDecision) @IsEnum(ReportDecision) decision: ReportDecision;
  /** `DISMISS` only; default `NO_ACTION`. `NOT_A_VIOLATION` lowers the reporter's trust (SAF-17). */
  @Field(() => DismissReason, { nullable: true })
  @IsOptional()
  @IsEnum(DismissReason)
  dismissReason?: DismissReason;
  /** Required for `ACTION`. */
  @Field(() => SanctionInput, { nullable: true })
  @IsOptional()
  @ValidateNested()
  @Type(() => SanctionInput)
  action?: SanctionInput;
  @Field(() => String)
  @IsString()
  @MinLength(MODERATION_RULES.noteMin)
  @MaxLength(MODERATION_RULES.noteMax)
  note: string;
}
