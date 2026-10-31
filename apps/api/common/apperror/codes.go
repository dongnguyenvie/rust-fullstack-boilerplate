package apperror

// Error codes: the strings of packages/core/src/constants/error-code.constant.ts (clients branch
// on them; keep them in sync) plus the transport codes of the HTTP layer.
const (
	// Transport: produced by the HTTP layer itself, not by a module (not in packages/core yet).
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
	CodeEntitlementRequired     = "ENTITLEMENT_REQUIRED"
	CodeTextContactInfo         = "TEXT_CONTACT_INFO"
	CodeNoteRequired            = "NOTE_REQUIRED"
	CodeInvalidTarget           = "INVALID_TARGET"

	// Accounts: member sign-in and the account itself.
	CodeInvalidEmail           = "INVALID_EMAIL"
	CodeInvalidPhone           = "INVALID_PHONE"
	CodePhoneCountryNotAllowed = "PHONE_COUNTRY_NOT_ALLOWED"
	CodeOtpExpired             = "OTP_EXPIRED"
	CodeOtpInvalid             = "OTP_INVALID"
	CodeOtpLocked              = "OTP_LOCKED"
	CodeOtpCooldown            = "OTP_COOLDOWN"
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
	CodeInvalidCredentials     = "INVALID_CREDENTIALS"
	CodeAdminLocked            = "ADMIN_LOCKED"
	CodeInvalidTotp            = "INVALID_TOTP"
	CodeChallengeExpired       = "CHALLENGE_EXPIRED"
	CodeTotpAlreadyEnrolled    = "TOTP_ALREADY_ENROLLED"
	CodeTotpSetupRequired      = "TOTP_SETUP_REQUIRED"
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

	// Photos.
	CodePhotosMax    = "PHOTOS_MAX"
	CodePhotoInvalid = "PHOTO_INVALID"
	CodeInvalidOrder = "INVALID_ORDER"

	// Chat.
	CodeMessageEmpty     = "MESSAGE_EMPTY"
	CodeMessageTooLong   = "MESSAGE_TOO_LONG"
	CodePhotoUnsupported = "PHOTO_UNSUPPORTED"
	CodeUnsendExpired    = "UNSEND_EXPIRED"
	CodeChatNotAllowed   = "CHAT_NOT_ALLOWED"

	// Safety.
	CodeDetailsRequired = "DETAILS_REQUIRED"

	// Moderation and appeals.
	CodeInvalidDuration    = "INVALID_DURATION"
	CodeActionRequired     = "ACTION_REQUIRED"
	CodeAlreadyResolved    = "ALREADY_RESOLVED"
	CodeReasonRequired     = "REASON_REQUIRED"
	CodeClaimed            = "CLAIMED"
	CodeNotEligible        = "NOT_ELIGIBLE"
	CodeAppealTokenInvalid = "APPEAL_TOKEN_INVALID"
	CodeAlreadyAppealed    = "ALREADY_APPEALED"
	CodeMessageLength      = "MESSAGE_LENGTH"

	// Notifications and marketing.
	CodeInvalidPushToken        = "INVALID_PUSH_TOKEN"
	CodeCampaignNotFound        = "CAMPAIGN_NOT_FOUND"
	CodeCampaignNotEditable     = "CAMPAIGN_NOT_EDITABLE"
	CodeInvalidSchedule         = "INVALID_SCHEDULE"
	CodeInvalidUnsubscribeToken = "INVALID_UNSUBSCRIBE_TOKEN"
	CodeNoTestRecipient         = "NO_TEST_RECIPIENT"

	// Subscriptions.
	CodeInvalidPurchase                 = "INVALID_PURCHASE"
	CodeUnknownProduct                  = "UNKNOWN_PRODUCT"
	CodePurchaseBelongsToAnotherAccount = "PURCHASE_BELONGS_TO_ANOTHER_ACCOUNT"
	CodeStoreUnavailable                = "STORE_UNAVAILABLE"
	CodeStoreNotSupported               = "STORE_NOT_SUPPORTED"

	// Support requests.
	CodeEmailRequired     = "EMAIL_REQUIRED"
	CodeAlreadyClosed     = "ALREADY_CLOSED"
	CodeInvalidCursor     = "INVALID_CURSOR"
	CodeNoRecipient       = "NO_RECIPIENT"
	CodeInvalidAttachment = "INVALID_ATTACHMENT"
)
