import { HttpException, HttpStatus } from '@nestjs/common';
import { MODERATION_ERRORS, type ModerationErrorCode } from '../moderation.constants';

const STATUS: Partial<Record<ModerationErrorCode, HttpStatus>> = {
  [MODERATION_ERRORS.notFound]: HttpStatus.NOT_FOUND,
  [MODERATION_ERRORS.alreadyResolved]: HttpStatus.CONFLICT,
  [MODERATION_ERRORS.claimed]: HttpStatus.CONFLICT,
  [MODERATION_ERRORS.alreadyVerified]: HttpStatus.CONFLICT,
  [MODERATION_ERRORS.alreadyPending]: HttpStatus.CONFLICT,
  [MODERATION_ERRORS.alreadyAppealed]: HttpStatus.CONFLICT,
  [MODERATION_ERRORS.rateLimited]: HttpStatus.TOO_MANY_REQUESTS,
};

/** Domain refusal with a stable `code`, same body shape as `SafetyError`. */
export class ModerationError extends HttpException {
  constructor(
    readonly code: ModerationErrorCode,
    extra: Record<string, unknown> = {},
  ) {
    const status = STATUS[code] ?? HttpStatus.BAD_REQUEST;
    super({ statusCode: status, code, message: code, error: code, ...extra }, status);
  }
}
