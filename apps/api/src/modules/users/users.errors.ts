import { HttpStatus } from '@nestjs/common';
import { UserErrorCode } from '@repo/core';
import { DomainError } from '@core/errors/domain-error';

const STATUS: Record<UserErrorCode, HttpStatus> = {
  [UserErrorCode.INVALID_FIRST_NAME]: HttpStatus.BAD_REQUEST,
  [UserErrorCode.UNDERAGE]: HttpStatus.FORBIDDEN,
  [UserErrorCode.INVALID_BIRTHDAY]: HttpStatus.BAD_REQUEST,
  [UserErrorCode.BIRTHDAY_LOCKED]: HttpStatus.FORBIDDEN,
  [UserErrorCode.INVALID_LOCATION]: HttpStatus.BAD_REQUEST,
  [UserErrorCode.ONBOARDING_INCOMPLETE]: HttpStatus.BAD_REQUEST,
  [UserErrorCode.IDENTITY_IN_USE]: HttpStatus.CONFLICT,
  [UserErrorCode.LAST_IDENTITY]: HttpStatus.CONFLICT,
  [UserErrorCode.ACCOUNT_BANNED]: HttpStatus.FORBIDDEN,
  [UserErrorCode.INVALID_EMAIL]: HttpStatus.BAD_REQUEST,
  [UserErrorCode.OTP_EXPIRED]: HttpStatus.BAD_REQUEST,
  [UserErrorCode.RESTORE_UNAVAILABLE]: HttpStatus.BAD_REQUEST,
  [UserErrorCode.NOT_FOUND]: HttpStatus.NOT_FOUND,
  [UserErrorCode.EXPORT_RATE_LIMITED]: HttpStatus.BAD_REQUEST,
  [UserErrorCode.EXPORT_NOT_READY]: HttpStatus.BAD_REQUEST,
  [UserErrorCode.EXPORT_EXPIRED]: HttpStatus.BAD_REQUEST,
  [UserErrorCode.ONBOARDING_REQUIRED]: HttpStatus.FORBIDDEN,
  [UserErrorCode.ENTITLEMENT_REQUIRED]: HttpStatus.FORBIDDEN,
  [UserErrorCode.PLACE_NOT_FOUND]: HttpStatus.NOT_FOUND,
  [UserErrorCode.RATE_LIMITED]: HttpStatus.TOO_MANY_REQUESTS,
};

export class UserError extends DomainError<UserErrorCode> {
  constructor(code: UserErrorCode, extra?: Record<string, unknown>) {
    super(code, STATUS[code], extra);
  }
}
