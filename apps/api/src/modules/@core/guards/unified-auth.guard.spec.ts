import { UnauthorizedException, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { IS_PROTECTED_KEY, UnifiedAuthGuard } from './unified-auth.guard';

const ctx = (handler: () => void = () => undefined, type = 'http', req: object = { id: 'r' }) =>
  ({
    getType: () => type,
    getHandler: () => handler,
    getClass: () => class {},
    switchToHttp: () => ({ getRequest: () => req }),
  }) as unknown as ExecutionContext;

describe('UnifiedAuthGuard', () => {
  const guard = new UnifiedAuthGuard(new Reflector());

  it('ADM-2: a route without @PoliciesGuard() is public', () => {
    expect(guard.canActivate(ctx())).toBe(true);
  });

  it('ADM-2: a protected route goes through the passport jwt strategy', () => {
    const handler = () => undefined;
    Reflect.defineMetadata(IS_PROTECTED_KEY, true, handler);
    const parent = Object.getPrototypeOf(UnifiedAuthGuard.prototype);
    const spy = jest.spyOn(parent, 'canActivate').mockReturnValue('delegated');
    expect(guard.canActivate(ctx(handler))).toBe('delegated');
    spy.mockRestore();
  });

  it('reads the request from the HTTP context', () => {
    const req = { id: 'r' };
    expect(guard.getRequest(ctx(undefined, 'http', req))).toBe(req);
  });

  it('ADM-2: no principal is Unauthorized, a strategy error is rethrown', () => {
    expect(() => guard.handleRequest(null as never, false as never)).toThrow(UnauthorizedException);
    const err = new Error('boom');
    expect(() => guard.handleRequest(err, false as never)).toThrow(err);
    expect(guard.handleRequest(null as never, { id: 'a' })).toEqual({ id: 'a' });
  });
});
