import { HttpStatus } from '@nestjs/common';
import { NotificationErrorCode } from '@repo/core';
import { DomainError } from '@core/errors/domain-error';

const STATUS: Record<NotificationErrorCode, HttpStatus> = {
  [NotificationErrorCode.INVALID_PUSH_TOKEN]: HttpStatus.BAD_REQUEST,
};

export class NotificationError extends DomainError<NotificationErrorCode> {
  constructor(code: NotificationErrorCode, extra?: Record<string, unknown>) {
    super(code, STATUS[code], extra);
  }
}
