import { HttpException, HttpStatus } from '@nestjs/common';
import { DISCOVERY_ERRORS, type DiscoveryErrorCode } from './discovery.constants';

const STATUS: Partial<Record<DiscoveryErrorCode, HttpStatus>> = {
  [DISCOVERY_ERRORS.onboardingRequired]: HttpStatus.FORBIDDEN,
  [DISCOVERY_ERRORS.profilePaused]: HttpStatus.FORBIDDEN,
  [DISCOVERY_ERRORS.boostActive]: HttpStatus.CONFLICT,
  [DISCOVERY_ERRORS.noBoostsLeft]: HttpStatus.FORBIDDEN,
  [DISCOVERY_ERRORS.themeNotFound]: HttpStatus.NOT_FOUND,
};

/** Domain refusal with a stable `code`, same body shape as `UserError` (ACC-91). */
export class DiscoveryError extends HttpException {
  constructor(
    readonly code: DiscoveryErrorCode,
    extra: Record<string, unknown> = {},
  ) {
    const status = STATUS[code] ?? HttpStatus.BAD_REQUEST;
    super({ statusCode: status, code, message: code, error: code, ...extra }, status);
  }
}
