import { HttpStatus } from '@nestjs/common';
import { MarketingErrorCode } from '@repo/core';
import { DomainError } from '@core/errors/domain-error';

const STATUS: Record<MarketingErrorCode, HttpStatus> = {
  [MarketingErrorCode.CAMPAIGN_NOT_FOUND]: HttpStatus.BAD_REQUEST,
  [MarketingErrorCode.CAMPAIGN_NOT_EDITABLE]: HttpStatus.BAD_REQUEST,
  [MarketingErrorCode.INVALID_SCHEDULE]: HttpStatus.BAD_REQUEST,
  [MarketingErrorCode.INVALID_UNSUBSCRIBE_TOKEN]: HttpStatus.BAD_REQUEST,
  [MarketingErrorCode.NO_TEST_RECIPIENT]: HttpStatus.BAD_REQUEST,
};

export class MarketingError extends DomainError<MarketingErrorCode> {
  constructor(code: MarketingErrorCode, extra?: Record<string, unknown>) {
    super(code, STATUS[code], extra);
  }
}
