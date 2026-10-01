import { HttpException, HttpStatus } from '@nestjs/common';
import { PROFILE_ERRORS, type ProfileErrorCode } from '../profiles.constants';

const STATUS: Partial<Record<ProfileErrorCode, HttpStatus>> = {
  [PROFILE_ERRORS.onboardingRequired]: HttpStatus.FORBIDDEN,
  [PROFILE_ERRORS.pauseNotAllowed]: HttpStatus.CONFLICT,
  [PROFILE_ERRORS.notFound]: HttpStatus.NOT_FOUND,
  [PROFILE_ERRORS.entitlementRequired]: HttpStatus.FORBIDDEN,
  [PROFILE_ERRORS.spotifyNotConnected]: HttpStatus.CONFLICT,
  [PROFILE_ERRORS.spotifyUnavailable]: HttpStatus.BAD_GATEWAY,
};

/** Domain refusal with a stable `code`, same body shape as `UserError` (ACC-91). */
export class ProfileError extends HttpException {
  constructor(
    readonly code: ProfileErrorCode,
    extra: Record<string, unknown> = {},
  ) {
    const status = STATUS[code] ?? HttpStatus.BAD_REQUEST;
    super({ statusCode: status, code, message: code, error: code, ...extra }, status);
  }
}
