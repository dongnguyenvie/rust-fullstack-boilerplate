import { Field, ID, InputType } from '@nestjs/graphql';
import { IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';
import { MODERATION_RULES } from '../moderation.constants';
import { SanctionInput } from './moderation.dto';

@InputType()
export class AdminModerateUserInput extends SanctionInput {
  @Field(() => ID) @IsUUID() userId: string;
  /** MOD-16: at least 10 characters, never shown to the member. */
  @Field(() => String)
  @IsString()
  @MinLength(MODERATION_RULES.noteMin)
  @MaxLength(MODERATION_RULES.noteMax)
  note: string;
  @Field(() => ID, { nullable: true }) @IsOptional() @IsUUID() reportId?: string;
}
