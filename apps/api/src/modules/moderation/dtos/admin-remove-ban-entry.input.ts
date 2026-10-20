import { Field, ID, InputType } from '@nestjs/graphql';
import { IsString, IsUUID, MaxLength, MinLength } from 'class-validator';
import { MODERATION_RULES } from '../moderation.constants';

@InputType()
export class AdminRemoveBanEntryInput {
  @Field(() => ID) @IsUUID() id: string;
  @Field(() => String)
  @IsString()
  @MinLength(MODERATION_RULES.noteMin)
  @MaxLength(MODERATION_RULES.noteMax)
  note: string;
}
