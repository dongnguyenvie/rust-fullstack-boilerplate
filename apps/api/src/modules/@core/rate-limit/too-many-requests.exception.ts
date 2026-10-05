import { HttpStatus } from '@nestjs/common';
import { ErrorCode } from '@repo/core';
import { DomainError } from '../errors/domain-error';

/**
 * 429 from a rate-limit guard or limiter, with the same body as a module's `RATE_LIMITED`
 * refusal: `code: 'RATE_LIMITED'` plus `retryAfterSeconds` (engineering spec "API errors").
 */
export class TooManyRequestsException extends DomainError<typeof ErrorCode.RATE_LIMITED> {
  constructor(retryAfterSeconds: number) {
    super(ErrorCode.RATE_LIMITED, HttpStatus.TOO_MANY_REQUESTS, { retryAfterSeconds });
  }
}
