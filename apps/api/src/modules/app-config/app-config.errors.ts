import { HttpStatus } from '@nestjs/common';
import { AppConfigErrorCode } from '@repo/core';
import { DomainError } from '@core/errors/domain-error';

const STATUS: Record<AppConfigErrorCode, HttpStatus> = {
  [AppConfigErrorCode.UPGRADE_REQUIRED]: 426 as HttpStatus,
  [AppConfigErrorCode.MAINTENANCE]: HttpStatus.SERVICE_UNAVAILABLE,
  [AppConfigErrorCode.INVALID_VERSION]: HttpStatus.BAD_REQUEST,
  [AppConfigErrorCode.VERSION_EXISTS]: HttpStatus.BAD_REQUEST,
};

export class AppConfigError extends DomainError<AppConfigErrorCode> {
  constructor(code: AppConfigErrorCode, extra?: Record<string, unknown>) {
    super(code, STATUS[code], extra);
  }
}
