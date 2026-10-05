import { HttpStatus } from '@nestjs/common';
import { MatchErrorCode } from '@repo/core';
import { DomainError } from '@core/errors/domain-error';

const STATUS: Record<MatchErrorCode, HttpStatus> = {
  [MatchErrorCode.NOT_FOUND]: HttpStatus.NOT_FOUND,
  [MatchErrorCode.ENTITLEMENT_REQUIRED]: HttpStatus.FORBIDDEN,
  [MatchErrorCode.EXTEND_NOT_ALLOWED]: HttpStatus.CONFLICT,
};

export class MatchError extends DomainError<MatchErrorCode> {
  constructor(code: MatchErrorCode, extra?: Record<string, unknown>) {
    super(code, STATUS[code], extra);
  }
}
