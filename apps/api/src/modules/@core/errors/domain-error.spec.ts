import { HttpException, HttpStatus } from '@nestjs/common';
import { ErrorCode } from '@repo/core';
import { DomainError } from './domain-error';

describe('DomainError', () => {
  it('ENG-51: is an HttpException carrying the given status', () => {
    const error = new DomainError(ErrorCode.NOT_FOUND, HttpStatus.NOT_FOUND);
    expect(error).toBeInstanceOf(HttpException);
    expect(error.getStatus()).toBe(HttpStatus.NOT_FOUND);
    expect(error.code).toBe(ErrorCode.NOT_FOUND);
  });

  it('ENG-51: body is { statusCode, code, message: code, error: code } with no human text', () => {
    const error = new DomainError(ErrorCode.PERMISSION_REQUIRED, HttpStatus.FORBIDDEN);
    expect(error.getResponse()).toEqual({
      statusCode: HttpStatus.FORBIDDEN,
      code: ErrorCode.PERMISSION_REQUIRED,
      message: ErrorCode.PERMISSION_REQUIRED,
      error: ErrorCode.PERMISSION_REQUIRED,
    });
    expect(error.message).toBe(ErrorCode.PERMISSION_REQUIRED);
  });

  it('ENG-51: extras travel in the body next to the code', () => {
    const error = new DomainError(ErrorCode.RATE_LIMITED, HttpStatus.TOO_MANY_REQUESTS, {
      retryAfterSeconds: 42,
    });
    expect(error.getResponse()).toEqual(
      expect.objectContaining({ code: ErrorCode.RATE_LIMITED, statusCode: 429, retryAfterSeconds: 42 }),
    );
  });

  it('module subclasses keep instanceof DomainError (ENG-53)', () => {
    class SampleError extends DomainError {}
    const error = new SampleError(ErrorCode.NOT_FOUND, HttpStatus.NOT_FOUND);
    expect(error).toBeInstanceOf(DomainError);
    expect(error.code).toBe(ErrorCode.NOT_FOUND);
  });
});
