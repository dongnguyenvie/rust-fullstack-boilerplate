import { HttpStatus } from '@nestjs/common';
import { SafetyErrorCode } from '@repo/core';
import { DomainError } from '@core/errors/domain-error';

const STATUS: Record<SafetyErrorCode, HttpStatus> = {
  [SafetyErrorCode.NOT_FOUND]: HttpStatus.NOT_FOUND,
  [SafetyErrorCode.INVALID_TARGET]: HttpStatus.BAD_REQUEST,
  [SafetyErrorCode.DETAILS_REQUIRED]: HttpStatus.BAD_REQUEST,
  [SafetyErrorCode.RATE_LIMITED]: HttpStatus.TOO_MANY_REQUESTS,
  [SafetyErrorCode.PEPPER_OUTDATED]: HttpStatus.BAD_REQUEST,
  [SafetyErrorCode.INVALID_HASHES]: HttpStatus.BAD_REQUEST,
};

export class SafetyError extends DomainError<SafetyErrorCode> {
  constructor(code: SafetyErrorCode, extra?: Record<string, unknown>) {
    super(code, STATUS[code], extra);
  }
}
