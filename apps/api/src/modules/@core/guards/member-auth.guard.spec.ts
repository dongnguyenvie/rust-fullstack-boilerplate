import { UnauthorizedException, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthErrorCode } from '@repo/core';
import type { ConsentService } from '@modules/auth/services/consent.service';
import { ConsentGuard, SKIP_CONSENT_KEY } from './member-auth.guard';

function httpContext(user?: { id: string }, handler: () => void = () => undefined): ExecutionContext {
  return {
    getType: () => 'http',
    getHandler: () => handler,
    getClass: () => class {},
    switchToHttp: () => ({ getRequest: () => ({ user }) }),
  } as unknown as ExecutionContext;
}

describe('ConsentGuard', () => {
  const consents = { hasCurrent: jest.fn() };
  const reflector = new Reflector();
  const guard = new ConsentGuard(reflector, consents as unknown as ConsentService);

  it('lets a member with current consent through', async () => {
    consents.hasCurrent.mockResolvedValue(true);
    await expect(guard.canActivate(httpContext({ id: 'u1' }))).resolves.toBe(true);
    expect(consents.hasCurrent).toHaveBeenCalledWith('u1');
  });

  it('refuses with CONSENT_REQUIRED when the current terms are not accepted (ACC-27)', async () => {
    consents.hasCurrent.mockResolvedValue(false);
    await expect(guard.canActivate(httpContext({ id: 'u1' }))).rejects.toThrow(AuthErrorCode.CONSENT_REQUIRED);
  });

  it('skips the check on @SkipConsent routes', async () => {
    const handler = () => undefined;
    Reflect.defineMetadata(SKIP_CONSENT_KEY, true, handler);
    await expect(guard.canActivate(httpContext(undefined, handler))).resolves.toBe(true);
    expect(consents.hasCurrent).not.toHaveBeenCalled();
  });

  it('rejects a request with no principal', async () => {
    await expect(guard.canActivate(httpContext())).rejects.toBeInstanceOf(UnauthorizedException);
  });
});
