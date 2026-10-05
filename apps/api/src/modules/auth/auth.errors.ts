import { HttpStatus } from '@nestjs/common';
import { AuthErrorCode } from '@repo/core';
import { DomainError } from '@core/errors/domain-error';

const STATUS: Record<AuthErrorCode, HttpStatus> = {
  [AuthErrorCode.INVALID_EMAIL]: HttpStatus.BAD_REQUEST,
  [AuthErrorCode.INVALID_PHONE]: HttpStatus.BAD_REQUEST,
  [AuthErrorCode.PHONE_COUNTRY_NOT_ALLOWED]: HttpStatus.BAD_REQUEST,
  [AuthErrorCode.OTP_EXPIRED]: HttpStatus.BAD_REQUEST,
  [AuthErrorCode.OTP_INVALID]: HttpStatus.BAD_REQUEST,
  [AuthErrorCode.OTP_LOCKED]: HttpStatus.BAD_REQUEST,
  [AuthErrorCode.OTP_COOLDOWN]: HttpStatus.TOO_MANY_REQUESTS,
  [AuthErrorCode.RATE_LIMITED]: HttpStatus.TOO_MANY_REQUESTS,
  [AuthErrorCode.INVALID_ID_TOKEN]: HttpStatus.UNAUTHORIZED,
  [AuthErrorCode.IDENTITY_IN_USE]: HttpStatus.CONFLICT,
  [AuthErrorCode.CONSENT_REQUIRED]: HttpStatus.FORBIDDEN,
  [AuthErrorCode.CONSENT_OUTDATED]: HttpStatus.FORBIDDEN,
  [AuthErrorCode.SESSION_REVOKED]: HttpStatus.UNAUTHORIZED,
  [AuthErrorCode.ACCOUNT_SUSPENDED]: HttpStatus.FORBIDDEN,
  [AuthErrorCode.ACCOUNT_BANNED]: HttpStatus.FORBIDDEN,
  [AuthErrorCode.ACCOUNT_PENDING_DELETION]: HttpStatus.FORBIDDEN,
};

export class AuthError extends DomainError<AuthErrorCode> {
  constructor(code: AuthErrorCode, extra?: Record<string, unknown>) {
    super(code, STATUS[code], extra);
  }
}
