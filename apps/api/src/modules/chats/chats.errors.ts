import { HttpStatus } from '@nestjs/common';
import { ChatErrorCode } from '@repo/core';
import { DomainError } from '@core/errors/domain-error';

const STATUS: Record<ChatErrorCode, HttpStatus> = {
  [ChatErrorCode.NOT_FOUND]: HttpStatus.NOT_FOUND,
  [ChatErrorCode.MESSAGE_EMPTY]: HttpStatus.BAD_REQUEST,
  [ChatErrorCode.MESSAGE_TOO_LONG]: HttpStatus.BAD_REQUEST,
  [ChatErrorCode.PHOTO_UNSUPPORTED]: HttpStatus.BAD_REQUEST,
  [ChatErrorCode.PHOTO_REJECTED]: HttpStatus.BAD_REQUEST,
  [ChatErrorCode.RATE_LIMITED]: HttpStatus.TOO_MANY_REQUESTS,
  [ChatErrorCode.CONFIRM_REQUIRED]: HttpStatus.BAD_REQUEST,
  [ChatErrorCode.GIF_UNAVAILABLE]: HttpStatus.BAD_REQUEST,
  [ChatErrorCode.VOICE_INVALID]: HttpStatus.BAD_REQUEST,
  [ChatErrorCode.UNSEND_EXPIRED]: HttpStatus.BAD_REQUEST,
  [ChatErrorCode.CALLS_LOCKED]: HttpStatus.BAD_REQUEST,
  [ChatErrorCode.CALL_BUSY]: HttpStatus.BAD_REQUEST,
};

export class ChatError extends DomainError<ChatErrorCode> {
  constructor(code: ChatErrorCode, extra?: Record<string, unknown>) {
    super(code, STATUS[code], extra);
  }
}
