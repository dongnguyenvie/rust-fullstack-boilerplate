import { Field, InputType } from '@nestjs/graphql';
import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { MODERATION_RULES } from '../moderation.constants';

/** MOD-82: no session; the token from the refused sign-in proves who is appealing. */
@InputType()
export class SubmitBanAppealInput {
  @Field() @IsString() @MaxLength(256) appealToken: string;
  /** Length is checked after trimming (`MESSAGE_LENGTH`). */
  @Field() @IsString() @MaxLength(MODERATION_RULES.appealMessageMax + 200) message: string;
  /** The app's language, used for the outcome mail. */
  @Field(() => String, { nullable: true }) @IsOptional() @IsIn(['en', 'vi']) locale?: string | null;
}
