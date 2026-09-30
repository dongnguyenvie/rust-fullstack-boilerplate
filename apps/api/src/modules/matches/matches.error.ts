import { HttpException, HttpStatus } from '@nestjs/common';
import { MATCH_ERRORS, type MatchErrorCode } from './matches.constants';

const STATUS: Record<MatchErrorCode, HttpStatus> = {
  [MATCH_ERRORS.notFound]: HttpStatus.NOT_FOUND,
  [MATCH_ERRORS.entitlementRequired]: HttpStatus.FORBIDDEN,
  [MATCH_ERRORS.extendNotAllowed]: HttpStatus.CONFLICT,
};

/** Domain refusal with a stable `code`, same body shape as `ProfileError`. */
export class MatchError extends HttpException {
  constructor(readonly code: MatchErrorCode) {
    const status = STATUS[code];
    super({ statusCode: status, code, message: code, error: code }, status);
  }
}
