import { HttpException, HttpStatus } from '@nestjs/common';
import { AuthErrorCode } from '@repo/core';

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

/**
 * Domain refusal with a stable `code` (accounts spec "Error codes"). The object body keeps
 * `statusCode` so the GraphQL `formatError` maps the status, and passes the body (code plus
 * extras such as `attemptsLeft`) to clients as `extensions.originalError`.
 */
export class AuthError extends HttpException {
  constructor(
    readonly code: AuthErrorCode,
    extra: Record<string, unknown> = {},
  ) {
    const status = STATUS[code];
    super({ statusCode: status, code, message: code, error: code, ...extra }, status);
  }
}
