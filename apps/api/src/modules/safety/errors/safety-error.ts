import { HttpException, HttpStatus } from '@nestjs/common';
import { SAFETY_ERRORS, type SafetyErrorCode } from '../safety.constants';

const STATUS: Partial<Record<SafetyErrorCode, HttpStatus>> = {
  [SAFETY_ERRORS.notFound]: HttpStatus.NOT_FOUND,
  [SAFETY_ERRORS.rateLimited]: HttpStatus.TOO_MANY_REQUESTS,
};

/** Domain refusal with a stable `code`, same body shape as `SwipeError`. */
export class SafetyError extends HttpException {
  constructor(
    readonly code: SafetyErrorCode,
    extra: Record<string, unknown> = {},
  ) {
    const status = STATUS[code] ?? HttpStatus.BAD_REQUEST;
    super({ statusCode: status, code, message: code, error: code, ...extra }, status);
  }
}
