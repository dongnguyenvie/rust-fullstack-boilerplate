import { Field, InputType, Int } from '@nestjs/graphql';
import { IsIn, IsInt, Max, Min } from 'class-validator';
import { CHAT_LIMITS, CHAT_PHOTO_TYPES } from '../chats.constants';

@InputType()
export class CreateChatPhotoUploadInput {
  @Field()
  @IsIn(CHAT_PHOTO_TYPES)
  contentType: string;

  @Field(() => Int)
  @IsInt()
  @Min(1)
  @Max(CHAT_LIMITS.photoMaxBytes)
  sizeBytes: number;
}
