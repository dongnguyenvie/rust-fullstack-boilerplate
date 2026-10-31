package apperror

// Error codes, the same strings as packages/core/src/constants/error-code.constant.ts for the kept
// modules (clients branch on them). The transport block has the codes of the HTTP layer itself.
const (
	// Transport: produced by the HTTP layer, not by a module.
	CodeInternal             = "INTERNAL"
	CodeValidationFailed     = "VALIDATION_FAILED"
	CodeBadRequest           = "BAD_REQUEST"
	CodeUnauthenticated      = "UNAUTHENTICATED"
	CodeForbidden            = "FORBIDDEN"
	CodeMethodNotAllowed     = "METHOD_NOT_ALLOWED"
	CodeNotAcceptable        = "NOT_ACCEPTABLE"
	CodePayloadTooLarge      = "PAYLOAD_TOO_LARGE"
	CodeUnsupportedMediaType = "UNSUPPORTED_MEDIA_TYPE"

	// Generic: any module may refuse with these.
	CodeNotFound                = "NOT_FOUND"
	CodeRateLimited             = "RATE_LIMITED"
	CodeTooManyAttempts         = "TOO_MANY_ATTEMPTS"
	CodeTemporarilyUnavailable  = "TEMPORARILY_UNAVAILABLE"
	CodeOperationInProgress     = "OPERATION_IN_PROGRESS"
	CodePermissionRequired      = "PERMISSION_REQUIRED"
	CodeResourceVersionConflict = "RESOURCE_VERSION_CONFLICT"
	CodeOnboardingRequired      = "ONBOARDING_REQUIRED"
	CodeNoteRequired            = "NOTE_REQUIRED"
	CodeInvalidTarget           = "INVALID_TARGET"

	// Accounts: member sign-in and the account itself.
	CodeInvalidEmail           = "INVALID_EMAIL"
	CodeInvalidPhone           = "INVALID_PHONE"
	CodePhoneCountryNotAllowed = "PHONE_COUNTRY_NOT_ALLOWED"
	CodeOTPExpired             = "OTP_EXPIRED"
	CodeOTPInvalid             = "OTP_INVALID"
	CodeOTPLocked              = "OTP_LOCKED"
	CodeOTPCooldown            = "OTP_COOLDOWN"
	CodeInvalidIDToken         = "INVALID_ID_TOKEN"
	CodeIdentityInUse          = "IDENTITY_IN_USE"
	CodeConsentRequired        = "CONSENT_REQUIRED"
	CodeConsentOutdated        = "CONSENT_OUTDATED"
	CodeSessionRevoked         = "SESSION_REVOKED"
	CodeAccountSuspended       = "ACCOUNT_SUSPENDED"
	CodeAccountBanned          = "ACCOUNT_BANNED"
	CodeAccountPendingDeletion = "ACCOUNT_PENDING_DELETION"
	CodeInvalidFirstName       = "INVALID_FIRST_NAME"
	CodeOnboardingIncomplete   = "ONBOARDING_INCOMPLETE"
	CodeLastIdentity           = "LAST_IDENTITY"
	CodeRestoreUnavailable     = "RESTORE_UNAVAILABLE"
	CodeExportRateLimited      = "EXPORT_RATE_LIMITED"
	CodeExportNotReady         = "EXPORT_NOT_READY"
	CodeExportExpired          = "EXPORT_EXPIRED"

	// Admin console accounts.
	CodeInvalidCredentials     = "INVALID_CREDENTIALS" //nolint:gosec // an error code, not a credential
	CodeAdminLocked            = "ADMIN_LOCKED"
	CodeInvalidTOTP            = "INVALID_TOTP"
	CodeChallengeExpired       = "CHALLENGE_EXPIRED"
	CodeTOTPAlreadyEnrolled    = "TOTP_ALREADY_ENROLLED"
	CodeTOTPSetupRequired      = "TOTP_SETUP_REQUIRED"
	CodeWeakPassword           = "WEAK_PASSWORD"
	CodeEmailInUse             = "EMAIL_IN_USE"
	CodeSelfChange             = "SELF_CHANGE"
	CodeLastAdmin              = "LAST_ADMIN"
	CodeInvalidRole            = "INVALID_ROLE"
	CodePasswordChangeRequired = "PASSWORD_CHANGE_REQUIRED"
	CodeInvalidRange           = "INVALID_RANGE"

	// App config and legal documents.
	CodeUpgradeRequired = "UPGRADE_REQUIRED"
	CodeMaintenance     = "MAINTENANCE"
	CodeInvalidVersion  = "INVALID_VERSION"
	CodeVersionExists   = "VERSION_EXISTS"

	// Uploads.
	CodeFileInvalid     = "FILE_INVALID"
	CodeFileMismatch    = "FILE_MISMATCH"
	CodeFileUnavailable = "FILE_UNAVAILABLE"
	CodeFileAttached    = "FILE_ATTACHED"

	// Notifications and marketing.
	CodeInvalidPushToken        = "INVALID_PUSH_TOKEN"
	CodeCampaignNotFound        = "CAMPAIGN_NOT_FOUND"
	CodeCampaignNotEditable     = "CAMPAIGN_NOT_EDITABLE"
	CodeInvalidSchedule         = "INVALID_SCHEDULE"
	CodeInvalidUnsubscribeToken = "INVALID_UNSUBSCRIBE_TOKEN" //nolint:gosec // an error code, not a credential
	CodeNoTestRecipient         = "NO_TEST_RECIPIENT"

	// Support requests.
	CodeEmailRequired     = "EMAIL_REQUIRED"
	CodeAlreadyClosed     = "ALREADY_CLOSED"
	CodeInvalidCursor     = "INVALID_CURSOR"
	CodeNoRecipient       = "NO_RECIPIENT"
	CodeInvalidAttachment = "INVALID_ATTACHMENT"
)
