import { UnauthorizedException } from '@nestjs/common';
import { createConfigFake } from '@test/index';
import { MemberJwtStrategy } from './member-jwt.strategy';

describe('MemberJwtStrategy', () => {
  const sessions = { isActive: jest.fn() };
  const strategy = new MemberJwtStrategy(createConfigFake({ 'jwt.publicKey': 'pk' }), sessions as never);

  it('ACC-36: returns the principal for a live member session', async () => {
    sessions.isActive.mockResolvedValue(true);
    await expect(strategy.validate({ typ: 'member', sub: 'u1', sid: 's1' })).resolves.toEqual({
      id: 'u1',
      sessionId: 's1',
    });
  });

  it('ACC-36: a revoked session is Unauthorized', async () => {
    sessions.isActive.mockResolvedValue(false);
    await expect(strategy.validate({ typ: 'member', sub: 'u1', sid: 's1' })).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it.each([
    ['an admin token', { typ: 'admin' as never, sub: 'u1', sid: 's1' }],
    ['no sid', { typ: 'member' as const, sub: 'u1' }],
    ['no sub', { typ: 'member' as const, sid: 's1' }],
  ])('ADM-1: %s is Unauthorized without a session lookup', async (_n, payload) => {
    await expect(strategy.validate(payload)).rejects.toBeInstanceOf(UnauthorizedException);
    expect(sessions.isActive).not.toHaveBeenCalled();
  });
});
