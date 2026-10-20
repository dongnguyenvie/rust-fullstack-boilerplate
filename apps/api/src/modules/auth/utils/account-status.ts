import { AuthErrorCode, MemberStatus, DAY_MS } from '@repo/core';
import { AuthError } from '../auth.errors';

export const DELETION_GRACE_DAYS = 30;

interface StatusFields {
  status: string;
  suspendedUntil: Date | null;
  deletedAt: Date | null;
}

/** Throws the status-table refusal (accounts spec "Member status") when the user cannot sign in. */
export function assertSignInAllowed(user: StatusFields, now = new Date()): void {
  if (user.status === MemberStatus.BANNED) throw new AuthError(AuthErrorCode.ACCOUNT_BANNED);
  if (user.status === MemberStatus.SUSPENDED) {
    if (!user.suspendedUntil || user.suspendedUntil > now) {
      throw new AuthError(AuthErrorCode.ACCOUNT_SUSPENDED, {
        until: user.suspendedUntil?.toISOString() ?? null,
      });
    }
  }
  if (user.status === MemberStatus.DELETED || user.deletedAt) {
    const purgeAt = user.deletedAt ? new Date(user.deletedAt.getTime() + DELETION_GRACE_DAYS * DAY_MS) : null;
    throw new AuthError(AuthErrorCode.ACCOUNT_PENDING_DELETION, { purgeAt: purgeAt?.toISOString() ?? null });
  }
}
