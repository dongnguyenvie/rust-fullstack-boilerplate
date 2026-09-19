import { HttpException, HttpStatus } from '@nestjs/common';
import { CHAT_ERRORS, type ChatErrorCode } from '../chats.constants';

const STATUS: Partial<Record<ChatErrorCode, HttpStatus>> = {
  [CHAT_ERRORS.notFound]: HttpStatus.NOT_FOUND,
  [CHAT_ERRORS.rateLimited]: HttpStatus.TOO_MANY_REQUESTS,
};

/** Domain refusal with a stable `code`, same body shape as `SwipeError`. */
export class ChatError extends HttpException {
  constructor(
    readonly code: ChatErrorCode,
    extra: Record<string, unknown> = {},
  ) {
    const status = STATUS[code] ?? HttpStatus.BAD_REQUEST;
    super({ statusCode: status, code, message: code, error: code, ...extra }, status);
  }
}
