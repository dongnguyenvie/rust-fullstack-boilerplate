import { Field, ID, InputType, ObjectType } from '@nestjs/graphql';
import { IsEnum, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { PhotoOutput } from '../../photos/dtos/photo.dto';
import { ReportContext, ReportReason, SAFETY_RULES } from '../safety.constants';

@InputType()
export class ReportUserInput {
  @Field(() => ID) @IsUUID() userId: string;
  @Field(() => ReportReason) @IsEnum(ReportReason) reason: ReportReason;
  /** Optional, required for `OTHER`. */
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() @MaxLength(SAFETY_RULES.detailsMax) details?: string;
  @Field(() => ReportContext) @IsEnum(ReportContext) context: ReportContext;
  /** From a chat (SAF-12). For `MATCH` and `PAST_CONTACT` the pair's conversation is found when omitted. */
  @Field(() => ID, { nullable: true }) @IsOptional() @IsUUID() conversationId?: string;
}

/** SAF-13: one row of Settings → Past matches. Only a first name and one photo; the row's only action is Report. */
@ObjectType()
export class ReportableContact {
  @Field(() => ID) userId: string;
  @Field(() => ID) matchId: string;
  @Field(() => String, { nullable: true }) firstName: string | null;
  @Field(() => PhotoOutput, { nullable: true }) photo: PhotoOutput | null;
  @Field(() => Date) matchedAt: Date;
  @Field(() => Date) endedAt: Date;
}
