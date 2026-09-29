import { HttpException, HttpStatus } from '@nestjs/common';
import type { MarketingErrorCode } from './marketing.constants';

/** Domain refusal with a stable `code`, same body shape as `NotificationError`. */
export class MarketingError extends HttpException {
  constructor(readonly code: MarketingErrorCode) {
    super({ statusCode: HttpStatus.BAD_REQUEST, code, message: code, error: code }, HttpStatus.BAD_REQUEST);
  }
}
