import { HttpStatus } from '@nestjs/common';
import { DiscoveryErrorCode } from '@repo/core';
import { DomainError } from '@core/errors/domain-error';

const STATUS: Record<DiscoveryErrorCode, HttpStatus> = {
  [DiscoveryErrorCode.LOCATION_REQUIRED]: HttpStatus.BAD_REQUEST,
  [DiscoveryErrorCode.ONBOARDING_REQUIRED]: HttpStatus.FORBIDDEN,
  [DiscoveryErrorCode.PROFILE_PAUSED]: HttpStatus.FORBIDDEN,
  [DiscoveryErrorCode.BOOST_ACTIVE]: HttpStatus.CONFLICT,
  [DiscoveryErrorCode.NO_BOOSTS_LEFT]: HttpStatus.FORBIDDEN,
  [DiscoveryErrorCode.THEME_NOT_FOUND]: HttpStatus.NOT_FOUND,
};

export class DiscoveryError extends DomainError<DiscoveryErrorCode> {
  constructor(code: DiscoveryErrorCode, extra?: Record<string, unknown>) {
    super(code, STATUS[code], extra);
  }
}
