import { HttpException, HttpStatus } from '@nestjs/common';
import type { NotificationErrorCode } from './notifications.constants';

/** Domain refusal with a stable `code`, same body shape as `ChatError`. */
export class NotificationError extends HttpException {
  constructor(readonly code: NotificationErrorCode) {
    super({ statusCode: HttpStatus.BAD_REQUEST, code, message: code, error: code }, HttpStatus.BAD_REQUEST);
  }
}
