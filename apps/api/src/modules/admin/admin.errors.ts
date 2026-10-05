import { HttpStatus } from '@nestjs/common';
import { AdminErrorCode } from '@repo/core';
import { DomainError } from '@core/errors/domain-error';

const STATUS: Record<AdminErrorCode, HttpStatus> = {
  [AdminErrorCode.INVALID_CREDENTIALS]: HttpStatus.UNAUTHORIZED,
  [AdminErrorCode.ADMIN_LOCKED]: HttpStatus.FORBIDDEN,
  [AdminErrorCode.INVALID_TOTP]: HttpStatus.UNAUTHORIZED,
  [AdminErrorCode.CHALLENGE_EXPIRED]: HttpStatus.UNAUTHORIZED,
  [AdminErrorCode.TOTP_ALREADY_ENROLLED]: HttpStatus.CONFLICT,
  [AdminErrorCode.TOTP_SETUP_REQUIRED]: HttpStatus.FORBIDDEN,
  [AdminErrorCode.WEAK_PASSWORD]: HttpStatus.BAD_REQUEST,
  [AdminErrorCode.SESSION_REVOKED]: HttpStatus.UNAUTHORIZED,
  [AdminErrorCode.EMAIL_IN_USE]: HttpStatus.CONFLICT,
  [AdminErrorCode.NOT_FOUND]: HttpStatus.NOT_FOUND,
  [AdminErrorCode.SELF_CHANGE]: HttpStatus.FORBIDDEN,
  [AdminErrorCode.LAST_ADMIN]: HttpStatus.CONFLICT,
  [AdminErrorCode.INVALID_ROLE]: HttpStatus.BAD_REQUEST,
  [AdminErrorCode.PASSWORD_CHANGE_REQUIRED]: HttpStatus.FORBIDDEN,
  [AdminErrorCode.INVALID_RANGE]: HttpStatus.BAD_REQUEST,
  [AdminErrorCode.PERMISSION_REQUIRED]: HttpStatus.FORBIDDEN,
  [AdminErrorCode.RESOURCE_VERSION_CONFLICT]: HttpStatus.CONFLICT,
};

export class AdminError extends DomainError<AdminErrorCode> {
  constructor(code: AdminErrorCode, extra?: Record<string, unknown>) {
    super(code, STATUS[code], extra);
  }
}
