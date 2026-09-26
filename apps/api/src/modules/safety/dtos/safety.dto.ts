import { Field, ID, InputType, Int, ObjectType } from '@nestjs/graphql';
import { Type } from 'class-transformer';
import { IsArray, IsEnum, IsOptional, IsString, IsUUID, Matches, MaxLength, ValidateNested } from 'class-validator';
import { PhotoOutput } from '../../photos/dtos/photo.dto';
import { ContactKind, ReportContext, ReportReason, SAFETY_RULES } from '../safety.constants';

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

/** SAF-49: what the device needs to hash its contacts. */
@ObjectType()
export class ContactBlockConfig {
  @Field() pepper: string;
  @Field() pepperVersion: string;
  @Field(() => Int) maxHashes: number;
}

/** SAF-55 */
@ObjectType()
export class ContactBlockSummary {
  @Field(() => Int) count: number;
  @Field(() => Date, { nullable: true }) syncedAt: Date | null;
  @Field(() => String, { nullable: true }) pepperVersion: string | null;
}

@InputType()
export class ContactHashInput {
  @Field(() => ContactKind) @IsEnum(ContactKind) kind: ContactKind;
  /** SHA-256 hex (SAF-49). */
  @Field() @IsString() @Matches(/^[0-9a-f]{64}$/) hash: string;
}

@InputType()
export class SyncContactBlocksInput {
  @Field() @IsString() pepperVersion: string;
  @Field(() => [ContactHashInput]) @IsArray() @ValidateNested({ each: true }) @Type(() => ContactHashInput) hashes: ContactHashInput[];
}
