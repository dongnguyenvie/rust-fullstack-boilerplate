import { PermissionKey } from '../enums/permission.enum';
import { RoleName } from '../enums/role-name.enum';

/**
 * The RBAC catalog — what each permission means and which roles grant it.
 * Shared by the API (schema seed + guards) and the admin console (UI gating + nav).
 *
 * Keys themselves live in PermissionKey; roles in RoleName. This file only adds
 * the human-facing descriptions and the role → permission mapping.
 */

export interface PermissionDef {
  key: PermissionKey;
  /** The `resource` half of `resource:verb` — the frontend groups by this. */
  resource: string;
  /** The `verb` half. */
  action: string;
  description: string;
}

/** Split `resource:verb` once, so resource/action can never drift from the key. */
const define = (key: PermissionKey, description: string): PermissionDef => {
  const [resource = '', action = ''] = key.split(':');
  return { key, resource, action, description };
};

/** Every permission, seeded into the `permissions` table. Matches the RBAC table in spec admin.md. */
export const PERMISSIONS: PermissionDef[] = [
  define(PermissionKey.USER_READ, 'Search members and view their detail and status'),
  define(PermissionKey.USER_READ_PRIVATE, 'View private member data (email, identities, devices, IP, birthday)'),
  define(PermissionKey.USER_WARN, 'Warn a member'),
  define(PermissionKey.USER_SUSPEND, 'Suspend a member'),
  define(PermissionKey.USER_BAN, 'Ban a member'),
  define(PermissionKey.USER_RESTORE, 'Restore a banned member'),
  define(PermissionKey.CONTENT_CLEAR, "Clear a member's content"),
  define(PermissionKey.REPORT_READ, 'Read user reports'),
  define(PermissionKey.REPORT_RESOLVE, 'Resolve user reports'),
  define(PermissionKey.PHOTO_REVIEW, 'Review photos flagged by automatic screening'),
  define(PermissionKey.FLAG_REVIEW, 'Review automatically flagged content'),
  define(PermissionKey.EVIDENCE_READ, 'Read chat snapshots attached to a report'),
  define(PermissionKey.BAN_LIST_READ, 'Read the ban list'),
  define(PermissionKey.BAN_LIST_WRITE, 'Edit the ban list'),
  define(PermissionKey.SUPPORT_READ, 'Read support tickets'),
  define(PermissionKey.SUPPORT_REPLY, 'Reply to support tickets'),
  define(PermissionKey.SUBSCRIPTION_READ, 'View member subscriptions'),
  define(PermissionKey.METRICS_READ, 'View the metrics dashboard'),
  define(PermissionKey.REVENUE_READ, 'View the revenue estimate on the metrics dashboard'),
  define(PermissionKey.AUDIT_READ, 'Read the admin audit log'),
  define(PermissionKey.APP_CONFIG_WRITE, 'Change app config (versions, maintenance, legal)'),
  define(PermissionKey.ADMIN_WRITE, 'Manage admins and roles, change a birthday'),
  define(PermissionKey.CAMPAIGN_WRITE, 'Create, test and schedule marketing email campaigns'),
];

const MODERATOR_PERMS: PermissionKey[] = [
  PermissionKey.USER_READ,
  PermissionKey.USER_WARN,
  PermissionKey.USER_SUSPEND,
  PermissionKey.CONTENT_CLEAR,
  PermissionKey.REPORT_READ,
  PermissionKey.REPORT_RESOLVE,
  PermissionKey.PHOTO_REVIEW,
  PermissionKey.FLAG_REVIEW,
  PermissionKey.EVIDENCE_READ,
  PermissionKey.BAN_LIST_READ,
  PermissionKey.SUPPORT_READ,
  PermissionKey.SUPPORT_REPLY,
  PermissionKey.SUBSCRIPTION_READ,
  PermissionKey.METRICS_READ,
];

// Strict superset of moderator: ban/restore, private data and internal ops.
const ADMIN_PERMS: PermissionKey[] = [
  ...MODERATOR_PERMS,
  PermissionKey.USER_READ_PRIVATE,
  PermissionKey.USER_BAN,
  PermissionKey.USER_RESTORE,
  PermissionKey.BAN_LIST_WRITE,
  PermissionKey.REVENUE_READ,
  PermissionKey.AUDIT_READ,
  PermissionKey.APP_CONFIG_WRITE,
  PermissionKey.ADMIN_WRITE,
  PermissionKey.CAMPAIGN_WRITE,
];

/** Role → the set of permissions it grants. */
export const ROLE_PERMISSIONS: Record<RoleName, PermissionKey[]> = {
  [RoleName.MODERATOR]: MODERATOR_PERMS,
  [RoleName.ADMIN]: ADMIN_PERMS,
};

export const ROLE_DESCRIPTIONS: Record<RoleName, string> = {
  [RoleName.MODERATOR]: 'Moderator — review reports, photos and flags, warn or suspend members, answer support',
  [RoleName.ADMIN]: 'Admin — everything a moderator can do, plus ban/restore, private data, audit log, app config and admins',
};

/** All valid permission keys (for validation / catalog checks). */
export const ALL_PERMISSION_KEYS: PermissionKey[] = Object.values(PermissionKey);

/** Permissions belonging to one resource — the frontend groups the matrix by this. */
export const permissionsForResource = (resource: string): PermissionDef[] =>
  PERMISSIONS.filter((p) => p.resource === resource);
