import { HttpException, HttpStatus } from '@nestjs/common';
import { APP_CONFIG_ERRORS } from './app-config.constants';

type AppConfigErrorCode = (typeof APP_CONFIG_ERRORS)[keyof typeof APP_CONFIG_ERRORS];

const STATUS: Record<AppConfigErrorCode, HttpStatus> = {
  [APP_CONFIG_ERRORS.upgradeRequired]: 426 as HttpStatus,
  [APP_CONFIG_ERRORS.maintenance]: HttpStatus.SERVICE_UNAVAILABLE,
  [APP_CONFIG_ERRORS.invalidVersion]: HttpStatus.BAD_REQUEST,
};

/** Domain refusal with a stable `code`, shaped like `AuthError` so clients read `originalError.code`. */
export class AppConfigError extends HttpException {
  constructor(
    readonly code: AppConfigErrorCode,
    extra: Record<string, unknown> = {},
  ) {
    const status = STATUS[code];
    super({ statusCode: status, code, message: code, error: code, ...extra }, status);
  }
}
