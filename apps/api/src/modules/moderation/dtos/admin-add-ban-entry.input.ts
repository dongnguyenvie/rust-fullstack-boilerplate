import { Field, InputType } from '@nestjs/graphql';
import { IsEnum, IsString, MaxLength, MinLength } from 'class-validator';
import { BanEntryKind, MODERATION_RULES } from '../moderation.constants';

/** MOD-23: the raw value is hashed and never stored. */
@InputType()
export class AdminAddBanEntryInput {
  @Field(() => BanEntryKind) @IsEnum(BanEntryKind) kind: BanEntryKind;
  @Field(() => String) @IsString() @MinLength(3) @MaxLength(320) value: string;
  @Field(() => String) @IsString() @MinLength(1) @MaxLength(MODERATION_RULES.reasonMax) reason: string;
  @Field(() => String)
  @IsString()
  @MinLength(MODERATION_RULES.noteMin)
  @MaxLength(MODERATION_RULES.noteMax)
  note: string;
}
