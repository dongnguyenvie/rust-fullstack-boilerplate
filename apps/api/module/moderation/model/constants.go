package model

import (
	"time"

	"api/internal/enum"
)

// Rules of moderation.md.
const (
	NoteMin        = 10
	SuspendDaysMin = 1
	SuspendDaysMax = 90
	ClaimTTL       = 30 * time.Minute
	ImageURLTTL    = 10 * time.Minute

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
)

// Ban entry kinds (ACC-70).
const (
	BanKindEmail           = "EMAIL"
	BanKindProviderSubject = "PROVIDER_SUBJECT"
	BanKindPhone           = "PHONE"
)

// OpenReportStatuses are the report states that still wait for a moderator.
var OpenReportStatuses = []enum.ReportStatus{enum.ReportStatusOpen, enum.ReportStatusInReview}

// Audit entity types and actions of this module (the admin audit vocabulary).
const (
	AuditEntityUser     = "User"
	AuditEntityReport   = "Report"
	AuditEntityUserFlag = "UserFlag"
	AuditEntityBanEntry = "BanEntry"
	AuditEntityAppeal   = "Appeal"

	AuditReportResolve  = "report.resolve"
	AuditFlagDismiss    = "flag.dismiss"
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
