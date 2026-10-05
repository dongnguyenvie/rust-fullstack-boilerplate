import { HttpStatus } from '@nestjs/common';
import { SubscriptionErrorCode } from '@repo/core';
import { DomainError } from '@core/errors/domain-error';

const STATUS: Record<SubscriptionErrorCode, HttpStatus> = {
  [SubscriptionErrorCode.INVALID_PURCHASE]: HttpStatus.BAD_REQUEST,
  [SubscriptionErrorCode.UNKNOWN_PRODUCT]: HttpStatus.BAD_REQUEST,
  [SubscriptionErrorCode.PURCHASE_BELONGS_TO_ANOTHER_ACCOUNT]: HttpStatus.CONFLICT,
  [SubscriptionErrorCode.STORE_UNAVAILABLE]: HttpStatus.SERVICE_UNAVAILABLE,
  [SubscriptionErrorCode.STORE_NOT_SUPPORTED]: HttpStatus.BAD_REQUEST,
  [SubscriptionErrorCode.PROMO_CODE_INVALID]: HttpStatus.BAD_REQUEST,
  [SubscriptionErrorCode.PROMO_CODE_ALREADY_REDEEMED]: HttpStatus.CONFLICT,
  [SubscriptionErrorCode.TOO_MANY_ATTEMPTS]: HttpStatus.TOO_MANY_REQUESTS,
  [SubscriptionErrorCode.INVITE_CODE_INVALID]: HttpStatus.BAD_REQUEST,
  [SubscriptionErrorCode.INVITE_ALREADY_APPLIED]: HttpStatus.CONFLICT,
  [SubscriptionErrorCode.INVITE_WINDOW_CLOSED]: HttpStatus.BAD_REQUEST,
  [SubscriptionErrorCode.INVITE_SELF]: HttpStatus.BAD_REQUEST,
  [SubscriptionErrorCode.INVITE_DEVICE_MATCH]: HttpStatus.BAD_REQUEST,
};

export class SubscriptionError extends DomainError<SubscriptionErrorCode> {
  constructor(code: SubscriptionErrorCode, extra?: Record<string, unknown>) {
    super(code, STATUS[code], extra);
  }
}
