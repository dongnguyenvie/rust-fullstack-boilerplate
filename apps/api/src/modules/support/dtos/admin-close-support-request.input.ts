import { Field, ID, InputType } from '@nestjs/graphql';
import { IsBoolean, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { SUPPORT_NOTE_MAX } from '../support.constants';

@InputType()
export class AdminCloseSupportRequestInput {
  @Field(() => ID) @IsUUID() id: string;
  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(SUPPORT_NOTE_MAX)
  note?: string;
  /** Email the note to the requester in their language. Needs a note. */
  @Field(() => Boolean, { nullable: true }) @IsOptional() @IsBoolean() replyToMember?: boolean;
}
