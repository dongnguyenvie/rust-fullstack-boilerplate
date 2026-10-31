package enum

import "slices"

// Permission is a staff permission, `resource:verb` (packages/core PermissionKey), trimmed to the
// kept modules. The value is persisted.
type Permission string

// Permission values.
const (
	PermUserRead        Permission = "user:read"
	PermUserReadPrivate Permission = "user:read_private"
	PermSupportRead     Permission = "support:read"
	PermSupportReply    Permission = "support:reply"
	PermMetricsRead     Permission = "metrics:read"
	PermAuditRead       Permission = "audit:read"
	PermAppConfigWrite  Permission = "app_config:write"
	PermAdminWrite      Permission = "admin:write"
	PermCampaignWrite   Permission = "campaign:write"
)

// Role is an admin account's role (admin_accounts.role).
type Role string

// Role values.
const (
	RoleModerator Role = "moderator"
	RoleAdmin     Role = "admin"
)

var moderatorPerms = []Permission{PermUserRead, PermSupportRead, PermSupportReply, PermMetricsRead}

// RolePermissions is the only source of staff authority (packages/core ROLE_PERMISSIONS);
// admin is a strict superset of moderator.
var RolePermissions = map[Role][]Permission{
	RoleModerator: moderatorPerms,
	RoleAdmin: append(slices.Clone(moderatorPerms),
		PermUserReadPrivate, PermAuditRead, PermAppConfigWrite, PermAdminWrite, PermCampaignWrite),
}

// Grants reports whether role grants perm.
func (r Role) Grants(perm Permission) bool {
	return slices.Contains(RolePermissions[r], perm)
}
