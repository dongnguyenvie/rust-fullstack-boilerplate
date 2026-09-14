import type { User } from '@core/prisma/generated';

/**
 * The ONLY user fields allowed to leave AuthService. Everything else on the
 * Prisma row — `password` (bcrypt hash), `twoFactorSecret`,
 * soft-delete metadata — is dropped here, at the service boundary.
 *
 * GraphQL already hides the secret columns via `@HideField`, but the REST
 * controller (`/api/auth/*`) serializes whatever the service returns, so this
 * whitelist — not the transport — is the guarantee.
 */
export const SAFE_AUTH_USER_FIELDS = [
  'id',
  'email',
  'phone',
  'name',
  'privileges',
  'isActive',
  'createdAt',
  'updatedAt',
  'twoFactorEnabled',
  'twoFactorMethod',
  'twoFactorEnabledAt',
] as const;

export type SafeAuthUser = Pick<User, (typeof SAFE_AUTH_USER_FIELDS)[number]>;

export function toSafeAuthUser(user: User): SafeAuthUser;
export function toSafeAuthUser(user: User | null): SafeAuthUser | null;
export function toSafeAuthUser(user: User | null): SafeAuthUser | null {
  if (!user) return null;
  // A fresh object built field-by-field: an explicit whitelist can never leak
  // a column added to the schema later, the way a delete/omit blacklist would.
  return {
    id: user.id,
    email: user.email,
    phone: user.phone,
    name: user.name,
    privileges: user.privileges,
    isActive: user.isActive,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
    twoFactorEnabled: user.twoFactorEnabled,
    twoFactorMethod: user.twoFactorMethod,
    twoFactorEnabledAt: user.twoFactorEnabledAt,
  };
}
