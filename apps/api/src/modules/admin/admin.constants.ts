import { registerEnumType } from '@nestjs/graphql';
import { HOUR_MS } from '@repo/core';

/** Admin account rules (ACC-80..85). */
export const ADMIN_PASSWORD_MIN_LENGTH = 12;
export const ADMIN_ACCESS_TTL_S = 15 * 60;
/** Absolute: refresh rotates the token but never extends the session. */
export const ADMIN_SESSION_TTL_MS = 12 * HOUR_MS;
export const ADMIN_CHALLENGE_TTL_S = 5 * 60;
export const ADMIN_CHALLENGE_AUDIENCE = 'admin-challenge';

/** ACC-83: this many failures inside the window lock the account for the lock duration. */
export const ADMIN_MAX_FAILURES = 5;
export const ADMIN_FAILURE_WINDOW_MS = 15 * 60 * 1000;
export const ADMIN_LOCK_MS = 15 * 60 * 1000;

/** ADM-20: the only operations an admin with a temporary password may call (resolver method names). */
export const ADMIN_PASSWORD_CHANGE_OPERATIONS: readonly string[] = ['adminChangePassword', 'adminMe', 'adminSignOut'];

export const ADMIN_RECOVERY_CODE_COUNT = 10;

export const ADMIN_USERS_PAGE_SIZE = 25;
export const ADMIN_MAX_PAGE_SIZE = 100;
/** ADM-19: lifetime of the signed photo URLs in user detail. */
export const ADMIN_PHOTO_URL_TTL_S = 10 * 60;

export enum AdminStatus {
  ACTIVE = 'ACTIVE',
  DISABLED = 'DISABLED',
}
registerEnumType(AdminStatus, { name: 'AdminStatus', description: 'Whether a staff account can sign in (ACC-80..85)' });
