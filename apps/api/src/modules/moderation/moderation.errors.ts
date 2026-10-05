import { HttpStatus } from '@nestjs/common';
import { ModerationErrorCode } from '@repo/core';
import { DomainError } from '@core/errors/domain-error';

const STATUS: Record<ModerationErrorCode, HttpStatus> = {
  [ModerationErrorCode.NOT_FOUND]: HttpStatus.NOT_FOUND,
  [ModerationErrorCode.NOTE_REQUIRED]: HttpStatus.BAD_REQUEST,
  [ModerationErrorCode.INVALID_DURATION]: HttpStatus.BAD_REQUEST,
  [ModerationErrorCode.ACTION_REQUIRED]: HttpStatus.BAD_REQUEST,
  [ModerationErrorCode.ALREADY_RESOLVED]: HttpStatus.CONFLICT,
  [ModerationErrorCode.INVALID_TARGET]: HttpStatus.BAD_REQUEST,
  [ModerationErrorCode.REASON_REQUIRED]: HttpStatus.BAD_REQUEST,
  [ModerationErrorCode.FIELD_REQUIRED]: HttpStatus.BAD_REQUEST,
  [ModerationErrorCode.CLAIMED]: HttpStatus.CONFLICT,
  [ModerationErrorCode.NOT_ELIGIBLE]: HttpStatus.BAD_REQUEST,
  [ModerationErrorCode.ALREADY_VERIFIED]: HttpStatus.CONFLICT,
  [ModerationErrorCode.ALREADY_PENDING]: HttpStatus.CONFLICT,
  [ModerationErrorCode.NO_APPROVED_PHOTO]: HttpStatus.BAD_REQUEST,
  [ModerationErrorCode.TOO_MANY_ATTEMPTS]: HttpStatus.BAD_REQUEST,
  [ModerationErrorCode.UPLOAD_MISSING]: HttpStatus.BAD_REQUEST,
  [ModerationErrorCode.APPEAL_TOKEN_INVALID]: HttpStatus.BAD_REQUEST,
  [ModerationErrorCode.ALREADY_APPEALED]: HttpStatus.CONFLICT,
  [ModerationErrorCode.MESSAGE_LENGTH]: HttpStatus.BAD_REQUEST,
  [ModerationErrorCode.RATE_LIMITED]: HttpStatus.TOO_MANY_REQUESTS,
  [ModerationErrorCode.PERMISSION_REQUIRED]: HttpStatus.FORBIDDEN,
};

export class ModerationError extends DomainError<ModerationErrorCode> {
  constructor(code: ModerationErrorCode, extra?: Record<string, unknown>) {
    super(code, STATUS[code], extra);
  }
}
