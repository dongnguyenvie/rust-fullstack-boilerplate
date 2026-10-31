// Code mirrored from packages/core/src/enums/permission.enum.ts; keep the values in sync.

package enum

// PermissionKey mirrors PermissionKey (packages/core enums/permission.enum.ts).
//
// Every grantable staff permission, in `resource:verb` form.
// RBAC covers staff only (admin console): members of the dating app carry no
// role. This enum is the single source of truth for permission keys — handlers
// check a member (`@PoliciesGuard({ permissions: [PermissionKey.ADMIN_WRITE] })`),
// the seed writes them into the `permissions` table, and roles grant a subset
// (see ROLE_PERMISSIONS). Never write the raw string.
// The *value* is persisted (permissions.key) — renaming a member is safe,
// changing its string value is a migration.
type PermissionKey string

// PermissionKey values.
const (
	PermissionKeyUserRead         PermissionKey = "user:read"
	PermissionKeyUserReadPrivate  PermissionKey = "user:read_private"
	PermissionKeyUserWarn         PermissionKey = "user:warn"
	PermissionKeyUserSuspend      PermissionKey = "user:suspend"
	PermissionKeyUserBan          PermissionKey = "user:ban"
	PermissionKeyUserRestore      PermissionKey = "user:restore"
	PermissionKeyContentClear     PermissionKey = "content:clear"
	PermissionKeyReportRead       PermissionKey = "report:read"
	PermissionKeyReportResolve    PermissionKey = "report:resolve"
	PermissionKeyPhotoReview      PermissionKey = "photo:review"
	PermissionKeyFlagReview       PermissionKey = "flag:review"
	PermissionKeyEvidenceRead     PermissionKey = "evidence:read"
	PermissionKeyBanListRead      PermissionKey = "ban_list:read"
	PermissionKeyBanListWrite     PermissionKey = "ban_list:write"
	PermissionKeySupportRead      PermissionKey = "support:read"
	PermissionKeySupportReply     PermissionKey = "support:reply"
	PermissionKeySubscriptionRead PermissionKey = "subscription:read"
	PermissionKeyMetricsRead      PermissionKey = "metrics:read"
	PermissionKeyRevenueRead      PermissionKey = "revenue:read"
	PermissionKeyAuditRead        PermissionKey = "audit:read"
	PermissionKeyAppConfigWrite   PermissionKey = "app_config:write"
	PermissionKeyAdminWrite       PermissionKey = "admin:write"
	PermissionKeyCampaignWrite    PermissionKey = "campaign:write"
)

// PermissionKeyValues lists every PermissionKey.
var PermissionKeyValues = []PermissionKey{PermissionKeyUserRead, PermissionKeyUserReadPrivate, PermissionKeyUserWarn, PermissionKeyUserSuspend, PermissionKeyUserBan, PermissionKeyUserRestore, PermissionKeyContentClear, PermissionKeyReportRead, PermissionKeyReportResolve, PermissionKeyPhotoReview, PermissionKeyFlagReview, PermissionKeyEvidenceRead, PermissionKeyBanListRead, PermissionKeyBanListWrite, PermissionKeySupportRead, PermissionKeySupportReply, PermissionKeySubscriptionRead, PermissionKeyMetricsRead, PermissionKeyRevenueRead, PermissionKeyAuditRead, PermissionKeyAppConfigWrite, PermissionKeyAdminWrite, PermissionKeyCampaignWrite}
