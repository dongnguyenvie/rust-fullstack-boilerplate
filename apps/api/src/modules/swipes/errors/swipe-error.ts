import { HttpException, HttpStatus } from '@nestjs/common';
import { SWIPE_ERRORS, type SwipeErrorCode } from '../swipes.constants';

const STATUS: Partial<Record<SwipeErrorCode, HttpStatus>> = {
  [SWIPE_ERRORS.onboardingRequired]: HttpStatus.FORBIDDEN,
  [SWIPE_ERRORS.profilePaused]: HttpStatus.FORBIDDEN,
  [SWIPE_ERRORS.notFound]: HttpStatus.NOT_FOUND,
  [SWIPE_ERRORS.alreadySwiped]: HttpStatus.CONFLICT,
  [SWIPE_ERRORS.likeLimitReached]: HttpStatus.TOO_MANY_REQUESTS,
  [SWIPE_ERRORS.superLikeLimitReached]: HttpStatus.TOO_MANY_REQUESTS,
  [SWIPE_ERRORS.rateLimited]: HttpStatus.TOO_MANY_REQUESTS,
  [SWIPE_ERRORS.entitlementRequired]: HttpStatus.FORBIDDEN,
  [SWIPE_ERRORS.rewindNotAllowed]: HttpStatus.CONFLICT,
  [SWIPE_ERRORS.temporarilyUnavailable]: HttpStatus.SERVICE_UNAVAILABLE,
};

/** Domain refusal with a stable `code`, same body shape as `UserError` (ACC-91). */
export class SwipeError extends HttpException {
  constructor(
    readonly code: SwipeErrorCode,
    extra: Record<string, unknown> = {},
  ) {
    const status = STATUS[code] ?? HttpStatus.BAD_REQUEST;
    super({ statusCode: status, code, message: code, error: code, ...extra }, status);
  }
}
