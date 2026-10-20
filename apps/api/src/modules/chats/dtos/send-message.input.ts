import { Field, ID, InputType, Int } from '@nestjs/graphql';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
} from 'class-validator';

@InputType()
export class SendMessageInput {
  @Field(() => ID)
  @IsUUID()
  conversationId: string;

  /** CHA-9: client-generated, the same on every retry. */
  @Field()
  @IsString()
  @Length(1, 64)
  clientMessageId: string;

  /** Text message; exactly one of `text`, `photoUploadId`, `gifId` and `voiceUploadId`. Length is checked after trimming (CHA-6). */
  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  text?: string | null;

  @Field(() => ID, { nullable: true })
  @IsOptional()
  @IsUUID()
  photoUploadId?: string | null;

  /** CHA-73: provider GIF id from `trendingGifs` / `searchGifs`. */
  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  @Length(1, 64)
  gifId?: string | null;

  /** CHA-82: confirmed `createChatVoiceUpload` id. */
  @Field(() => ID, { nullable: true })
  @IsOptional()
  @IsUUID()
  voiceUploadId?: string | null;

  /** CHA-80: required with `voiceUploadId`. */
  @Field(() => Int, { nullable: true })
  @IsOptional()
  @IsInt()
  voiceDurationMs?: number | null;

  /** CHA-83: up to 48 samples 0–100; clamped and trimmed by the server. */
  @Field(() => [Int], { nullable: true })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(200)
  @IsInt({ each: true })
  voiceWaveform?: number[] | null;

  /** CHA-60: "Send anyway" after `CONFIRM_REQUIRED`. */
  @Field(() => Boolean, { nullable: true })
  @IsOptional()
  @IsBoolean()
  confirmed?: boolean | null;
}
