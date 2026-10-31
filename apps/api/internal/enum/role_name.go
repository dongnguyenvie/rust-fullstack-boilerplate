// Code mirrored from packages/core/src/enums/role-name.enum.ts; keep the values in sync.

package enum

// RoleName mirrors RoleName (packages/core enums/role-name.enum.ts).
//
// An admin account's role (`admin_accounts.role`). A role grants a fixed PermissionKey set (see
// ROLE_PERMISSIONS); ADMIN's set is a strict superset of MODERATOR's. Members of the app have no role.
// The *value* is persisted, so renaming a member is safe but changing its string value is a migration.
type RoleName string

// RoleName values.
const (
	RoleNameModerator RoleName = "moderator"
	RoleNameAdmin     RoleName = "admin"
)

// RoleNameValues lists every RoleName.
var RoleNameValues = []RoleName{RoleNameModerator, RoleNameAdmin}
