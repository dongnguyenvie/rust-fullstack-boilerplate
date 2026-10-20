import { BadRequestException, HttpStatus, InternalServerErrorException, Logger } from '@nestjs/common';
import type { CallHandler, ExecutionContext } from '@nestjs/common';
import { ErrorCode } from '@repo/core';
import { firstValueFrom, of, throwError } from 'rxjs';
import { createConfigFake } from '@test/index';
import { DomainError } from '@core/errors/domain-error';
import { ErrorsInterceptor } from './errors.interceptor';

const contextOf = (type: string) => ({ getType: () => type }) as unknown as ExecutionContext;
const failing = (err: unknown): CallHandler => ({ handle: () => throwError(() => err) });

async function caught(interceptor: ErrorsInterceptor, type: string, err: unknown): Promise<unknown> {
  try {
    await firstValueFrom(interceptor.intercept(contextOf(type), failing(err)));
  } catch (e) {
    return e;
  }
  throw new Error('expected the stream to error');
}

describe('ErrorsInterceptor', () => {
  beforeEach(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
  });
  afterEach(() => jest.restoreAllMocks());

  const make = (isDevelopment: boolean) =>
    new ErrorsInterceptor(createConfigFake({ 'env.isDevelopment': isDevelopment }));

  it('passes successful results through untouched', async () => {
    const result = await firstValueFrom(
      make(false).intercept(contextOf('http'), { handle: () => of({ ok: true }) }),
    );
    expect(result).toEqual({ ok: true });
  });

  it('ENG-51: rethrows any error unchanged in a GraphQL context (Apollo formats it)', async () => {
    const original = new Error('db exploded');
    expect(await caught(make(false), 'graphql', original)).toBe(original);
  });

  it('ENG-51: keeps an HTTP DomainError (code and status) as is', async () => {
    const domain = new DomainError(ErrorCode.NOT_FOUND, HttpStatus.NOT_FOUND);
    expect(await caught(make(false), 'http', domain)).toBe(domain);
    const builtin = new BadRequestException();
    expect(await caught(make(false), 'http', builtin)).toBe(builtin);
  });

  it('ENG-57: maps an unknown HTTP error to a 500 without leaking its message in production', async () => {
    const err = (await caught(
      make(false),
      'http',
      new Error('secret connection string'),
    )) as InternalServerErrorException;
    expect(err).toBeInstanceOf(InternalServerErrorException);
    expect(err.getStatus()).toBe(500);
    expect(JSON.stringify(err.getResponse())).not.toContain('secret connection string');
    expect(err.message).toBe('Internal server error');
    expect(Logger.prototype.error).toHaveBeenCalled();
  });

  it('shows the original message in development', async () => {
    const err = (await caught(make(true), 'http', new Error('boom'))) as InternalServerErrorException;
    expect(err).toBeInstanceOf(InternalServerErrorException);
    expect(err.message).toBe('boom');
  });

  it('maps a non-Error throw to a 500 too', async () => {
    const err = await caught(make(true), 'http', 'a string');
    expect(err).toBeInstanceOf(InternalServerErrorException);
    expect((err as InternalServerErrorException).message).toBe('Unexpected error');
  });
});
