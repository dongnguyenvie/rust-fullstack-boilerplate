import { Field, ID, InputType } from '@nestjs/graphql';
import { IsEnum, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';
import { AppealDecision, MODERATION_RULES } from '../moderation.constants';

/** MOD-85: the note is internal, never shown to the member. */
@InputType()
export class AdminDecideBanAppealInput {
  @Field(() => ID) @IsUUID() appealId: string;
  @Field(() => AppealDecision) @IsEnum(AppealDecision) decision: AppealDecision;
  @Field()
  @IsString()
  @MinLength(MODERATION_RULES.noteMin)
  @MaxLength(MODERATION_RULES.noteMax)
  note: string;
}
