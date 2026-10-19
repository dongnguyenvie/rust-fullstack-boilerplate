import { HttpStatus } from '@nestjs/common';
import { UserErrorCode } from '@repo/core';
import { DomainError } from '@core/errors/domain-error';
import { UserError } from './users.errors';

describe('UserError', () => {
  it.each([
    [UserErrorCode.INVALID_FIRST_NAME, HttpStatus.BAD_REQUEST],
    [UserErrorCode.UNDERAGE, HttpStatus.FORBIDDEN],
    [UserErrorCode.INVALID_BIRTHDAY, HttpStatus.BAD_REQUEST],
    [UserErrorCode.BIRTHDAY_LOCKED, HttpStatus.FORBIDDEN],
    [UserErrorCode.INVALID_LOCATION, HttpStatus.BAD_REQUEST],
    [UserErrorCode.ONBOARDING_INCOMPLETE, HttpStatus.BAD_REQUEST],
    [UserErrorCode.NOT_FOUND, HttpStatus.NOT_FOUND],
    [UserErrorCode.IDENTITY_IN_USE, HttpStatus.CONFLICT],
    [UserErrorCode.RATE_LIMITED, HttpStatus.TOO_MANY_REQUESTS],
  ])('ENG-53: %s maps to HTTP %d', (code, status) => {
    expect(new UserError(code).getStatus()).toBe(status);
  });

  it('ENG-53: every UserErrorCode has a status', () => {
    for (const code of Object.values(UserErrorCode)) {
      expect(typeof new UserError(code).getStatus()).toBe('number');
    }
  });

  it('ENG-51: is a DomainError whose body is the code plus extras, never human text', () => {
    const error = new UserError(UserErrorCode.ONBOARDING_INCOMPLETE, { nextStep: 'PHOTOS' });
    expect(error).toBeInstanceOf(DomainError);
    expect(error.code).toBe(UserErrorCode.ONBOARDING_INCOMPLETE);
    expect(error.getResponse()).toEqual({
      statusCode: HttpStatus.BAD_REQUEST,
      code: UserErrorCode.ONBOARDING_INCOMPLETE,
      message: UserErrorCode.ONBOARDING_INCOMPLETE,
      error: UserErrorCode.ONBOARDING_INCOMPLETE,
      nextStep: 'PHOTOS',
    });
  });
});
