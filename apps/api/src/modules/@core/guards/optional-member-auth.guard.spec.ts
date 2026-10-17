import { OptionalMemberAuthGuard } from './optional-member-auth.guard';

describe('OptionalMemberAuthGuard', () => {
  const guard = new OptionalMemberAuthGuard();

  it('lets an anonymous caller through with no principal', () => {
    expect(guard.handleRequest(null, false)).toBeUndefined();
  });

  it('keeps the principal of a valid member token', () => {
    const principal = { id: 'u1', sessionId: 's1' };
    expect(guard.handleRequest(null, principal)).toBe(principal);
  });

  it('treats a strategy error (bad or expired token) as anonymous', () => {
    expect(guard.handleRequest(new Error('jwt expired'), false)).toBeUndefined();
  });
});
