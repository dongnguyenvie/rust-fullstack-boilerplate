package enum

import "slices"

// Which permissions each admin role grants: the only source of staff authority (packages/core
// constants/rbac.constant.ts ROLE_PERMISSIONS, the RBAC table of admin.md). Admin is a strict
// superset of moderator.

var moderatorPermissions = []PermissionKey{
	PermissionKeyUserRead,
	PermissionKeyUserWarn,
	PermissionKeyUserSuspend,
	PermissionKeyContentClear,
	PermissionKeyReportRead,
	PermissionKeyReportResolve,
	PermissionKeyPhotoReview,
	PermissionKeyFlagReview,
	PermissionKeyEvidenceRead,
	PermissionKeyBanListRead,
	PermissionKeySupportRead,
	PermissionKeySupportReply,
	PermissionKeySubscriptionRead,
	PermissionKeyMetricsRead,
}

// RolePermissions is role → the permissions it grants.
var RolePermissions = map[RoleName][]PermissionKey{
	RoleNameModerator: moderatorPermissions,
	RoleNameAdmin: append(slices.Clone(moderatorPermissions),
		PermissionKeyUserReadPrivate,
		PermissionKeyUserBan,
		PermissionKeyUserRestore,
		PermissionKeyBanListWrite,
		PermissionKeyRevenueRead,
		PermissionKeyAuditRead,
		PermissionKeyAppConfigWrite,
		PermissionKeyAdminWrite,
		PermissionKeyCampaignWrite,
	),
}

// Grants reports whether role grants perm.
func (r RoleName) Grants(perm PermissionKey) bool {
	return slices.Contains(RolePermissions[r], perm)
}
