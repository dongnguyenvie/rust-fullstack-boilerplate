import { Injectable } from '@nestjs/common';
import { FileFeatureType, ChatErrorCode } from '@repo/core';
import { FilesService } from '@modules/files';
import { CHAT_LIMITS, CHAT_PHOTO_TYPES, CHAT_VOICE_TYPES } from '../chats.constants';
import { ChatError } from '../chats.errors';
import type { ChatMessage } from '../dtos/chat.dto';
import type { CreateChatPhotoUploadInput } from '../dtos/create-chat-photo-upload.input';
import type { CreateChatPhotoUploadOutput } from '../dtos/create-chat-photo-upload.output';
import type { CreateChatVoiceUploadInput } from '../dtos/create-chat-voice-upload.input';
import type { CreateChatVoiceUploadOutput } from '../dtos/create-chat-voice-upload.output';

const EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/heic': 'heic',
  'audio/mp4': 'm4a',
  'audio/aac': 'aac',
  'audio/webm': 'webm',
};

/**
 * The files of photo and voice messages (CHA-7, CHA-81, CHA-82): private
 * presigned uploads, the confirmation a send checks, and short-lived signed
 * read URLs.
 */
@Injectable()
export class ChatMediaService {
  constructor(private readonly files: FilesService) {}

  /** Step 1 of a photo message: a private presigned PUT (CHA-7). */
  async createPhotoUpload(
    userId: string,
    input: CreateChatPhotoUploadInput,
  ): Promise<CreateChatPhotoUploadOutput> {
    if (!CHAT_PHOTO_TYPES.includes(input.contentType) || input.sizeBytes > CHAT_LIMITS.photoMaxBytes) {
      throw new ChatError(ChatErrorCode.PHOTO_UNSUPPORTED);
    }
    const upload = await this.files.createPresignedUpload(
      {
        filename: `chat.${EXTENSIONS[input.contentType]}`,
        contentType: input.contentType,
        fileSize: input.sizeBytes,
        featureType: FileFeatureType.CHAT_PHOTO,
        isPublic: false,
      },
      userId,
    );
    return { uploadId: upload.file.id, uploadUrl: upload.uploadUrl, expiresAt: upload.expiresAt };
  }

  /** CHA-82 step 1: a private presigned PUT for a voice note (CHA-81). */
  async createVoiceUpload(
    userId: string,
    input: CreateChatVoiceUploadInput,
  ): Promise<CreateChatVoiceUploadOutput> {
    if (!CHAT_VOICE_TYPES.includes(input.contentType) || input.sizeBytes > CHAT_LIMITS.voiceMaxBytes) {
      throw new ChatError(ChatErrorCode.VOICE_INVALID);
    }
    const upload = await this.files.createPresignedUpload(
      {
        filename: `voice.${EXTENSIONS[input.contentType]}`,
        contentType: input.contentType,
        fileSize: input.sizeBytes,
        featureType: FileFeatureType.CHAT_VOICE,
        isPublic: false,
      },
      userId,
    );
    return { uploadId: upload.file.id, uploadUrl: upload.uploadUrl, expiresAt: upload.expiresAt };
  }

  /** Signed URL for a photo message, valid a few minutes; only members reach a message (CHA-2). */
  async photoUrl(message: Pick<ChatMessage, 'photoKey' | 'photoBucket'>): Promise<string | null> {
    if (!message.photoKey || !message.photoBucket) return null;
    return this.files.getReadUrl(message.photoKey, message.photoBucket, false, CHAT_LIMITS.photoUrlTtlS);
  }

  /** CHA-82: signed URL for a voice note, same rules as `photoUrl`. */
  async voiceUrl(message: Pick<ChatMessage, 'voiceKey' | 'voiceBucket'>): Promise<string | null> {
    if (!message.voiceKey || !message.voiceBucket) return null;
    return this.files.getReadUrl(message.voiceKey, message.voiceBucket, false, CHAT_LIMITS.photoUrlTtlS);
  }

  /** Confirms the upload (S3 size and type check) and that it is the caller's chat photo. */
  async confirmPhoto(userId: string, uploadId: string) {
    let file;
    try {
      file = await this.files.confirmUpload(uploadId, userId);
    } catch {
      throw new ChatError(ChatErrorCode.PHOTO_UNSUPPORTED);
    }
    if (file.featureType !== FileFeatureType.CHAT_PHOTO || !CHAT_PHOTO_TYPES.includes(file.contentType)) {
      throw new ChatError(ChatErrorCode.PHOTO_UNSUPPORTED);
    }
    return file;
  }

  /** CHA-82: the confirmed upload must be the caller's chat voice note of an accepted type. */
  async confirmVoice(userId: string, uploadId: string) {
    let file;
    try {
      file = await this.files.confirmUpload(uploadId, userId);
    } catch {
      throw new ChatError(ChatErrorCode.VOICE_INVALID);
    }
    if (file.featureType !== FileFeatureType.CHAT_VOICE || !CHAT_VOICE_TYPES.includes(file.contentType)) {
      throw new ChatError(ChatErrorCode.VOICE_INVALID);
    }
    return file;
  }
}
