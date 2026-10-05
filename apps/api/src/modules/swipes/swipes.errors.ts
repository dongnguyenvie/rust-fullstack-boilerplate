import { HttpStatus } from '@nestjs/common';
import { SwipeErrorCode } from '@repo/core';
import { DomainError } from '@core/errors/domain-error';

const STATUS: Record<SwipeErrorCode, HttpStatus> = {
  [SwipeErrorCode.ONBOARDING_REQUIRED]: HttpStatus.FORBIDDEN,
  [SwipeErrorCode.LOCATION_REQUIRED]: HttpStatus.BAD_REQUEST,
  [SwipeErrorCode.PROFILE_PAUSED]: HttpStatus.FORBIDDEN,
  [SwipeErrorCode.NOT_FOUND]: HttpStatus.NOT_FOUND,
  [SwipeErrorCode.ALREADY_SWIPED]: HttpStatus.CONFLICT,
  [SwipeErrorCode.LIKE_LIMIT_REACHED]: HttpStatus.TOO_MANY_REQUESTS,
  [SwipeErrorCode.SUPER_LIKE_LIMIT_REACHED]: HttpStatus.TOO_MANY_REQUESTS,
  [SwipeErrorCode.RATE_LIMITED]: HttpStatus.TOO_MANY_REQUESTS,
  [SwipeErrorCode.ENTITLEMENT_REQUIRED]: HttpStatus.FORBIDDEN,
  [SwipeErrorCode.REWIND_NOT_ALLOWED]: HttpStatus.CONFLICT,
  [SwipeErrorCode.TEMPORARILY_UNAVAILABLE]: HttpStatus.SERVICE_UNAVAILABLE,
};

export class SwipeError extends DomainError<SwipeErrorCode> {
  constructor(code: SwipeErrorCode, extra?: Record<string, unknown>) {
    super(code, STATUS[code], extra);
  }
}
