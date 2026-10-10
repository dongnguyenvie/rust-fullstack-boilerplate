import { Field, InputType, Int } from '@nestjs/graphql';
import { IsIn, IsInt, Max, Min } from 'class-validator';
import { CHAT_LIMITS, CHAT_VOICE_TYPES } from '../chats.constants';

@InputType()
export class CreateChatVoiceUploadInput {
  @Field()
  @IsIn(CHAT_VOICE_TYPES)
  contentType: string;

  @Field(() => Int)
  @IsInt()
  @Min(1)
  @Max(CHAT_LIMITS.voiceMaxBytes)
  sizeBytes: number;
}
