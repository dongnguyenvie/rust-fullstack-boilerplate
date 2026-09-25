import { PermissionKey } from '@repo/core';
import { ADMIN_NAV, ROUTES } from '~/config/routes';
import { useAdminSessionStore } from './session/admin-session-store';

/**
 * Per-screen permissions (admin.md Screens). The screen's permission is the
 * one on its ADMIN_NAV entry; sub-routes (`/admin/users/:id`) inherit their
 * section's. The UI only hides; the API checks every call (ADM-2, ADM-7).
 */
export function screenPermission(path: string): PermissionKey | null {
  const entry = ADMIN_NAV.find(
    (item) => item.to !== ROUTES.admin.dashboard && (path === item.to || path.startsWith(`${item.to}/`)),
  );
  return entry?.permission ?? null;
}

/** `can(PermissionKey.USER_BAN)` for the signed-in admin. */
export function useAdminPermissions() {
  const store = useAdminSessionStore();
  const can = (permission: PermissionKey | null) => permission === null || store.permissions.includes(permission);
  return { can };
}
