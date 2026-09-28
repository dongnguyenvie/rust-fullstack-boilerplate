import { HttpException, HttpStatus } from '@nestjs/common';

/** Wire values of the `code` field on admin errors (accounts spec "Error codes"). */
export enum AdminErrorCode {
  INVALID_CREDENTIALS = 'INVALID_CREDENTIALS',
  ADMIN_LOCKED = 'ADMIN_LOCKED',
  INVALID_TOTP = 'INVALID_TOTP',
  CHALLENGE_EXPIRED = 'CHALLENGE_EXPIRED',
  TOTP_ALREADY_ENROLLED = 'TOTP_ALREADY_ENROLLED',
  TOTP_SETUP_REQUIRED = 'TOTP_SETUP_REQUIRED',
  WEAK_PASSWORD = 'WEAK_PASSWORD',
  SESSION_REVOKED = 'SESSION_REVOKED',
  EMAIL_IN_USE = 'EMAIL_IN_USE',
  NOT_FOUND = 'NOT_FOUND',
  SELF_CHANGE = 'SELF_CHANGE',
  LAST_ADMIN = 'LAST_ADMIN',
  INVALID_ROLE = 'INVALID_ROLE',
  PASSWORD_CHANGE_REQUIRED = 'PASSWORD_CHANGE_REQUIRED',
  INVALID_RANGE = 'INVALID_RANGE',
}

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
};

/** Domain refusal with a stable `code`; same body shape as `AuthError` so `formatError` maps it. */
export class AdminError extends HttpException {
  constructor(
    readonly code: AdminErrorCode,
    extra: Record<string, unknown> = {},
  ) {
    const status = STATUS[code];
    super({ statusCode: status, code, message: code, error: code, ...extra }, status);
  }
}
