package model

import (
	"time"

	"api/internal/enum"
)

// Rules of moderation.md.
const (
	NoteMin              = 10
	SuspendDaysMin       = 1
	SuspendDaysMax       = 90
	AutoRejectionsToFlag = 3
	AutoRejectionsWindow = 24 * time.Hour
	ClaimTTL             = 30 * time.Minute
	ReuploadMaxDistance  = 10
	RejectedRetention    = 30 * 24 * time.Hour
	FaceMinConfidence    = 90.0
	ImageURLTTL          = 10 * time.Minute
	SweepMinAge          = time.Minute

	AppealMessageMin   = 20
	AppealMessageMax   = 2000
	AppealTokenTTL     = 30 * time.Minute
	AppealRateMax      = 5
	AppealRateWindow   = time.Hour
	AppealReportsShown = 20

	// UnappealableReason is a ban reason that cannot be appealed in the app (MOD-80, MOD-18).
	UnappealableReason = "underage"
	// AppealOverturnedReason is the reason key of the restore an overturn runs (MOD-86).
	AppealOverturnedReason = "appeal_overturned"

	MaxVerificationRejections  = 5
	VerificationAttemptsWindow = 24 * time.Hour
	StartedVerificationTTL     = 24 * time.Hour
	SelfieRetention            = 30 * 24 * time.Hour
	DefaultAutoApproveAt       = 95.0
	MaxReferences              = 5
	SelfieMaxBytes             = 10 * 1024 * 1024
	WarningsToSuggestSuspend   = 3
)

// The image a screening or a face check is given: an EXIF-free JPEG of at most this side
// (MOD-69, MOD-91).
const (
	ScreeningMaxSide = 2048
	ScreeningQuality = 85
)

// DefaultRejectAt, DefaultReviewAt and DefaultRejectLabels are the thresholds of MOD-4 when the
// environment sets none.
const (
	DefaultRejectAt = 90.0
	DefaultReviewAt = 50.0
)

// DefaultRejectLabels are the labels that reject at DefaultRejectAt (MOD-4).
var DefaultRejectLabels = []string{"Explicit Nudity", "Explicit", "Sexual Activity", "Violence"}

// RejectedHashesChecked is how many of a member's rejected dHashes a new photo is compared with
// (MOD-9).
const RejectedHashesChecked = 500

// Verification request states (`STARTED` is internal; the member sees NONE / PENDING / ...).
const (
	VerificationStarted  = "STARTED"
	VerificationPending  = "PENDING"
	VerificationApproved = "APPROVED"
	VerificationRejected = "REJECTED"
)

// Reasons the pipeline writes itself (MOD-5, MOD-6, MOD-9).
const (
	ReasonScreeningFailed = "screening_failed"
	ReasonNoFace          = "no_face"
	ReasonReupload        = "reupload_of_rejected"
)

// VerificationRejectReasons are the keys of MOD-65.
var VerificationRejectReasons = []string{"pose_mismatch", "face_mismatch", "not_live", "low_quality", "multiple_people", "other"}

// Ban entry kinds (ACC-70).
const (
	BanKindEmail           = "EMAIL"
	BanKindProviderSubject = "PROVIDER_SUBJECT"
	BanKindPhone           = "PHONE"
)

// OpenReportStatuses are the report states that still wait for a moderator.
var OpenReportStatuses = []enum.ReportStatus{enum.ReportStatusOpen, enum.ReportStatusInReview}

// RejectedKeyPrefix is where a rejected image is kept for 30 days: <prefix><review id> (MOD-7).
const RejectedKeyPrefix = "moderation/rejected/"

// Audit entity types and actions of this module (the admin audit vocabulary).
const (
	AuditEntityUser         = "User"
	AuditEntityReport       = "Report"
	AuditEntityUserFlag     = "UserFlag"
	AuditEntityPhoto        = "Photo"
	AuditEntityVerification = "Verification"
	AuditEntityBanEntry     = "BanEntry"
	AuditEntityAppeal       = "Appeal"

	AuditReportResolve  = "report.resolve"
	AuditFlagDismiss    = "flag.dismiss"
	AuditPhotoApprove   = "photo.approve"
	AuditPhotoReject    = "photo.reject"
	AuditVerifyApprove  = "verification.approve"
	AuditVerifyReject   = "verification.reject"
	AuditEvidenceView   = "evidence.view"
	AuditBanListAdd     = "ban_list.add"
	AuditBanListRemove  = "ban_list.remove"
	AuditAppealUphold   = "appeal.uphold"
	AuditAppealOverturn = "appeal.overturn"
)

// AuditEntry is one admin audit entry of a decision; Actor empty is the system (MOD-32).
type AuditEntry struct {
	Actor, Action, Entity, EntityID, Target string
	Before, After                           any
}
