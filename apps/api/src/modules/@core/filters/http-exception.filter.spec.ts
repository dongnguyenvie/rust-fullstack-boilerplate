import { HttpStatus, Logger, NotFoundException } from '@nestjs/common';
import type { ArgumentsHost } from '@nestjs/common';
import { ErrorCode } from '@repo/core';
import { DomainError } from '@core/errors/domain-error';
import { captureError } from '../observability/capture-error';
import { AllExceptionsFilter } from './http-exception.filter';

jest.mock('../observability/capture-error', () => ({ captureError: jest.fn() }));

function httpHost(request: Record<string, unknown> = { method: 'POST', url: '/api/x' }) {
  const json = jest.fn();
  const status = jest.fn(() => ({ json }));
  const host = {
    getType: () => 'http',
    switchToHttp: () => ({ getResponse: () => ({ status }), getRequest: () => request }),
  } as unknown as ArgumentsHost;
  return { host, status, json };
}

describe('AllExceptionsFilter', () => {
  let filter: AllExceptionsFilter;

  beforeEach(() => {
    filter = new AllExceptionsFilter();
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
  });
  afterEach(() => jest.restoreAllMocks());

  it('ENG-51: rethrows in a GraphQL context so Apollo formats the error', () => {
    const host = { getType: () => 'graphql' } as unknown as ArgumentsHost;
    const domain = new DomainError(ErrorCode.NOT_FOUND, HttpStatus.NOT_FOUND);
    expect(() => filter.catch(domain, host)).toThrow(domain);
    const unknown = new Error('boom');
    expect(() => filter.catch(unknown, host)).toThrow(unknown);
  });

  it('ENG-51: an HTTP DomainError answers with its status and the code as message, not reported', () => {
    const { host, status, json } = httpHost();
    filter.catch(
      new DomainError(ErrorCode.RATE_LIMITED, HttpStatus.TOO_MANY_REQUESTS, { retryAfterSeconds: 5 }),
      host,
    );
    expect(status).toHaveBeenCalledWith(429);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({ statusCode: 429, message: ErrorCode.RATE_LIMITED, path: '/api/x' }),
    );
    expect(captureError).not.toHaveBeenCalled();
  });

  it('keeps a built-in HttpException status and message', () => {
    const { host, status, json } = httpHost();
    filter.catch(new NotFoundException('nope'), host);
    expect(status).toHaveBeenCalledWith(404);
    expect(json).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 404, message: 'nope' }));
  });

  it('ENG-57: an unknown error is a 500 that does not leak its message, and is reported', () => {
    const { host, status, json } = httpHost({
      method: 'GET',
      url: '/api/y',
      user: { id: 'u1' },
      id: 'req-1',
    });
    const error = new Error('password=hunter2');
    filter.catch(error, host);
    expect(status).toHaveBeenCalledWith(500);
    const body = json.mock.calls[0][0];
    expect(body).toEqual(
      expect.objectContaining({ statusCode: 500, message: 'Internal server error', path: '/api/y' }),
    );
    expect(JSON.stringify(body)).not.toContain('hunter2');
    expect(typeof body.timestamp).toBe('string');
    expect(captureError).toHaveBeenCalledWith(error, { userId: 'u1', requestId: 'req-1' });
  });

  it('a body-parser client error (expose + 4xx status) keeps its status and is not reported', () => {
    const { host, status, json } = httpHost();
    const tooLarge = Object.assign(new Error('request entity too large'), { status: 413, expose: true });
    filter.catch(tooLarge, host);
    expect(status).toHaveBeenCalledWith(413);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({ statusCode: 413, message: 'request entity too large' }),
    );
    expect(captureError).not.toHaveBeenCalled();
  });

  it('a non-exposed or 5xx `status` error is still an internal error', () => {
    const { host, status } = httpHost();
    filter.catch(Object.assign(new Error('x'), { status: 400, expose: false }), host);
    expect(status).toHaveBeenLastCalledWith(500);
    filter.catch(Object.assign(new Error('x'), { status: 503, expose: true }), host);
    expect(status).toHaveBeenLastCalledWith(500);
  });
});
