import { AuthErrorCode, MemberStatus, DAY_MS } from '@repo/core';
import { AuthError } from '../auth.errors';
import { assertSignInAllowed, DELETION_GRACE_DAYS } from './account-status';

const now = new Date('2026-03-15T09:00:00Z');
const user = (o: Partial<{ status: string; suspendedUntil: Date | null; deletedAt: Date | null }>) => ({
  status: MemberStatus.ACTIVE as string,
  suspendedUntil: null,
  deletedAt: null,
  ...o,
});
const codeOf = (fn: () => void) => {
  try {
    fn();
  } catch (e) {
    return e as AuthError;
  }
  throw new Error('did not throw');
};

describe('assertSignInAllowed', () => {
  it('lets active and onboarding members in', () => {
    expect(() => assertSignInAllowed(user({}), now)).not.toThrow();
    expect(() => assertSignInAllowed(user({ status: MemberStatus.ONBOARDING }), now)).not.toThrow();
  });

  it('refuses a banned member', () => {
    expect(codeOf(() => assertSignInAllowed(user({ status: MemberStatus.BANNED }), now)).code).toBe(
      AuthErrorCode.ACCOUNT_BANNED,
    );
  });

  it('refuses a suspended member until the end date, with the date', () => {
    const until = new Date(now.getTime() + DAY_MS);
    const err = codeOf(() =>
      assertSignInAllowed(user({ status: MemberStatus.SUSPENDED, suspendedUntil: until }), now),
    );
    expect(err.code).toBe(AuthErrorCode.ACCOUNT_SUSPENDED);
    expect(err.getResponse()).toMatchObject({ until: until.toISOString() });
  });

  it('refuses an open-ended suspension', () => {
    expect(codeOf(() => assertSignInAllowed(user({ status: MemberStatus.SUSPENDED }), now)).code).toBe(
      AuthErrorCode.ACCOUNT_SUSPENDED,
    );
  });

  it('lets a member in once the suspension has lapsed', () => {
    const past = new Date(now.getTime() - 1000);
    expect(() =>
      assertSignInAllowed(user({ status: MemberStatus.SUSPENDED, suspendedUntil: past }), now),
    ).not.toThrow();
  });

  it('ACC-62: a deleted member gets ACCOUNT_PENDING_DELETION with the purge date', () => {
    const deletedAt = new Date(now.getTime() - DAY_MS);
    const err = codeOf(() => assertSignInAllowed(user({ status: MemberStatus.DELETED, deletedAt }), now));
    expect(err.code).toBe(AuthErrorCode.ACCOUNT_PENDING_DELETION);
    expect(err.getResponse()).toMatchObject({
      purgeAt: new Date(deletedAt.getTime() + DELETION_GRACE_DAYS * DAY_MS).toISOString(),
    });
  });
});
