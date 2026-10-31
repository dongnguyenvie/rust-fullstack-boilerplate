package model

import "time"

// Account rules.
const (
	// MinMemberAge and MaxMemberAge bound a confirmed birthday (packages/core member constants).
	MinMemberAge = 18
	MaxMemberAge = 100
	// FirstNameMax is in characters, after trimming (PRO-3).
	FirstNameMax = 30
	// DeleteAccountReasonMax is the optional deletion reason (ACC-60).
	DeleteAccountReasonMax = 500
	// PhotosMin is the photos onboarding needs (PHOTO_LIMITS.min).
	PhotosMin = 2
	// UnderageBlockDays: an identity that failed the 18+ check stays blocked (P1.2, ACC-74).
	UnderageBlockDays = 365
	// DeletionGraceDays: a deleted account can be restored, then it is purged (ACC-61, ACC-62).
	DeletionGraceDays = 30
	// LocationThrottleBypassKm: a move further than this always passes the throttle (PRO-10).
	LocationThrottleBypassKm = 1
	// LocationMinInterval is the default of USERS_LOCATION_MIN_INTERVAL_S (PRO-10).
	LocationMinInterval = 15 * time.Minute
	// ContactChangeTTL is a pending change of email or phone (ACC-47), the OTP TTL.
	ContactChangeTTL = 10 * time.Minute
)

// Data export (ACC-140..145).
const (
	ExportCooldown       = 24 * time.Hour
	ExportTTL            = 7 * 24 * time.Hour
	ExportDownloadURLTTL = 5 * time.Minute
)

// Passport (DIS-110..118).
const (
	PassportSnapKm        = 100
	PassportRecentMax     = 5
	PlaceQueryMin         = 2
	PlaceSearchDefault    = 10
	PlaceSearchMax        = 20
	PassportChangesPerDay = 10
	PassportChangeWindow  = 24 * time.Hour
)

// Admin member search (ADM-8..10).
const (
	AdminUsersPageSize = 25
	AdminMaxPageSize   = 100
	AdminHistoryLimit  = 200
	AdminReportLimit   = 100
)

// Jobs of the users module.
const (
	JobPurgeAccount     = "users.purge-account"
	JobRevokeAppleGrant = "users.revoke-apple-grant"
	JobBuildDataExport  = "users.build-data-export"
	// JobPurgeSweep re-enqueues purges lost by the queue (ACC-108), hourly.
	JobPurgeSweep = "users.purge-sweep"
	// JobExportExpiry deletes export files past their 7 days (ACC-144), hourly.
	JobExportExpiry = "users.export-expiry"
)

// Audit vocabulary used here (admin audit log).
const (
	AuditActionPermissionDenied = "permission_denied"
	AuditEntityAdminAccount     = "AdminAccount"
)

// PurgedEmail is the users.email of a purged tombstone (ACC-61).
func PurgedEmail(userID string) string { return "deleted+" + userID + "@purged.invalid" }

// PhoneUserEmail is the placeholder users.email of a phone-only member (ACC-152); never mailed.
func PhoneUserEmail(userID string) string { return "phone-" + userID + "@phone.invalid" }
