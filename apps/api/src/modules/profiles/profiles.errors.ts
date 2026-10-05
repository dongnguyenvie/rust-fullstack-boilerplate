import { HttpStatus } from '@nestjs/common';
import { ProfileErrorCode } from '@repo/core';
import { DomainError } from '@core/errors/domain-error';

const STATUS: Record<ProfileErrorCode, HttpStatus> = {
  [ProfileErrorCode.INVALID_INTEREST]: HttpStatus.BAD_REQUEST,
  [ProfileErrorCode.INVALID_AGE_RANGE]: HttpStatus.BAD_REQUEST,
  [ProfileErrorCode.INVALID_PROFILE_FIELD]: HttpStatus.BAD_REQUEST,
  [ProfileErrorCode.INVALID_DISTANCE]: HttpStatus.BAD_REQUEST,
  [ProfileErrorCode.ONBOARDING_REQUIRED]: HttpStatus.FORBIDDEN,
  [ProfileErrorCode.PAUSE_NOT_ALLOWED]: HttpStatus.CONFLICT,
  [ProfileErrorCode.NOT_FOUND]: HttpStatus.NOT_FOUND,
  [ProfileErrorCode.ENTITLEMENT_REQUIRED]: HttpStatus.FORBIDDEN,
  [ProfileErrorCode.INVALID_PROMPT]: HttpStatus.BAD_REQUEST,
  [ProfileErrorCode.SPOTIFY_NOT_CONNECTED]: HttpStatus.CONFLICT,
  [ProfileErrorCode.SPOTIFY_UNAVAILABLE]: HttpStatus.BAD_GATEWAY,
};

export class ProfileError extends DomainError<ProfileErrorCode> {
  constructor(code: ProfileErrorCode, extra?: Record<string, unknown>) {
    super(code, STATUS[code], extra);
  }
}
