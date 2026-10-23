import { createHash, randomBytes } from 'crypto';
import type { RedisService } from '@core/redis/redis.service';

/** ACC-62: lifetime of the restore token handed out with ACCOUNT_PENDING_DELETION. */
export const RESTORE_TOKEN_TTL_S = 15 * 60;

/**
 * ACC-62: a deleted account cannot sign in, so the sign-in that hits
 * `ACCOUNT_PENDING_DELETION` hands out a short-lived, single-use restore token
 * proving the caller just authenticated as that user. `restoreAccount` redeems it.
 * Plain functions: auth issues one, the users module's `restoreAccount` redeems it.
 */
const key = (token: string) => `account-restore:${createHash('sha256').update(token).digest('hex')}`;

export async function issueRestoreToken(redis: RedisService, userId: string): Promise<string | null> {
  const token = randomBytes(32).toString('base64url');
  try {
    await redis.getClient().set(key(token), userId, 'EX', RESTORE_TOKEN_TTL_S);
    return token;
  } catch {
    // Redis down: the client cannot offer restore this time; signing in again retries.
    return null;
  }
}

/** Returns the user id and burns the token, or null when it is unknown or expired. */
export async function redeemRestoreToken(redis: RedisService, token: string): Promise<string | null> {
  return (await redis.getClient().getdel(key(token))) ?? null;
}
