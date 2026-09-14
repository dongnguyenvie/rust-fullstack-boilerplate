/**
 * The seeded staff roles. A Role grants a fixed PermissionKey set (see
 * ROLE_PERMISSIONS); ADMIN's set is a strict superset of MODERATOR's.
 * SUPER_ADMIN is deliberately not here — it is a break-glass Privilege flag,
 * not a role. Members of the app have no role.
 *
 * The *value* is persisted (roles.name) and matched by the seed, so renaming a
 * member is safe but changing its string value is a migration.
 */
export enum RoleName {
  MODERATOR = 'moderator',
  ADMIN = 'admin',
}
