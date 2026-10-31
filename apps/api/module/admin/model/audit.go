package model

// Audit vocabulary of the admin core (core/audit/admin-audit-vocabulary.ts).
const (
	EntityAdminAccount = "AdminAccount"

	ActionSignIn         = "admin.sign_in"
	ActionSignInFailed   = "admin.sign_in_failed"
	ActionLocked         = "admin.locked"
	ActionSignOut        = "admin.sign_out"
	ActionTotpEnrolled   = "admin.totp_enrolled"
	ActionTotpReset      = "admin.totp_reset"
	ActionPasswordChange = "admin.password_change"
	ActionCreate         = "admin.create"
	ActionRoleSet        = "admin.role_set"
	ActionDisable        = "admin.disable"
	ActionEnable         = "admin.enable"
)
