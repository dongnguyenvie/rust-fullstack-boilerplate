import { HttpException, HttpStatus } from '@nestjs/common';
import { USER_ERRORS, type UserErrorCode } from '../users.constants';

const STATUS: Partial<Record<UserErrorCode, HttpStatus>> = {
  [USER_ERRORS.underage]: HttpStatus.FORBIDDEN,
  [USER_ERRORS.birthdayLocked]: HttpStatus.FORBIDDEN,
  [USER_ERRORS.accountBanned]: HttpStatus.FORBIDDEN,
  [USER_ERRORS.identityInUse]: HttpStatus.CONFLICT,
  [USER_ERRORS.lastIdentity]: HttpStatus.CONFLICT,
  [USER_ERRORS.notFound]: HttpStatus.NOT_FOUND,
  [USER_ERRORS.onboardingRequired]: HttpStatus.FORBIDDEN,
  [USER_ERRORS.entitlementRequired]: HttpStatus.FORBIDDEN,
  [USER_ERRORS.placeNotFound]: HttpStatus.NOT_FOUND,
  [USER_ERRORS.rateLimited]: HttpStatus.TOO_MANY_REQUESTS,
};

/** Domain refusal with a stable `code`, same body shape as `AuthError` (ACC-91). */
export class UserError extends HttpException {
  constructor(
    readonly code: UserErrorCode,
    extra: Record<string, unknown> = {},
  ) {
    const status = STATUS[code] ?? HttpStatus.BAD_REQUEST;
    super({ statusCode: status, code, message: code, error: code, ...extra }, status);
  }
}
