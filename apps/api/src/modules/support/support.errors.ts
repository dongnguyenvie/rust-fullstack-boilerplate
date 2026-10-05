import { HttpStatus } from '@nestjs/common';
import { SupportErrorCode } from '@repo/core';
import { DomainError } from '@core/errors/domain-error';

const STATUS: Record<SupportErrorCode, HttpStatus> = {
  [SupportErrorCode.EMAIL_REQUIRED]: HttpStatus.BAD_REQUEST,
  [SupportErrorCode.NOT_FOUND]: HttpStatus.NOT_FOUND,
  [SupportErrorCode.ALREADY_CLOSED]: HttpStatus.BAD_REQUEST,
  [SupportErrorCode.INVALID_CURSOR]: HttpStatus.BAD_REQUEST,
  [SupportErrorCode.NOTE_REQUIRED]: HttpStatus.BAD_REQUEST,
  [SupportErrorCode.NO_RECIPIENT]: HttpStatus.BAD_REQUEST,
  [SupportErrorCode.INVALID_ATTACHMENT]: HttpStatus.BAD_REQUEST,
  [SupportErrorCode.RATE_LIMITED]: HttpStatus.TOO_MANY_REQUESTS,
};

export class SupportError extends DomainError<SupportErrorCode> {
  constructor(code: SupportErrorCode, extra?: Record<string, unknown>) {
    super(code, STATUS[code], extra);
  }
}
