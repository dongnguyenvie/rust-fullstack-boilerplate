import { HttpException, HttpStatus } from '@nestjs/common';
import { SUBSCRIPTION_ERRORS, type SubscriptionErrorCode } from './subscriptions.constants';

const STATUS: Record<SubscriptionErrorCode, HttpStatus> = {
  [SUBSCRIPTION_ERRORS.invalidPurchase]: HttpStatus.BAD_REQUEST,
  [SUBSCRIPTION_ERRORS.unknownProduct]: HttpStatus.BAD_REQUEST,
  [SUBSCRIPTION_ERRORS.purchaseBelongsToAnotherAccount]: HttpStatus.CONFLICT,
  [SUBSCRIPTION_ERRORS.storeUnavailable]: HttpStatus.SERVICE_UNAVAILABLE,
  [SUBSCRIPTION_ERRORS.storeNotSupported]: HttpStatus.BAD_REQUEST,
};

/** Domain refusal with a stable `code`, same body shape as `MatchError`. */
export class SubscriptionError extends HttpException {
  constructor(readonly code: SubscriptionErrorCode) {
    const status = STATUS[code];
    super({ statusCode: status, code, message: code, error: code }, status);
  }
}
