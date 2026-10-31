package model

import (
	"time"

	"api/internal/enum"
)

// Day is 24 h.
const Day = 24 * time.Hour

// OpenReportStatuses count toward auto-hide and are merged into by SAF-11.
var OpenReportStatuses = []enum.ReportStatus{enum.ReportStatusOpen, enum.ReportStatusInReview}

// UrgentReasons put a report at URGENT (moderation.md Queues, SAF-35).
var UrgentReasons = []enum.ReportReason{enum.ReportReasonUnderage, enum.ReportReasonHarassment}

// Flag resolutions (SAF-22, SAF-28).
const (
	ResolutionClear   = "CLEAR"
	ResolutionDismiss = "DISMISS"
	ResolutionRestore = "RESTORE"
	ResolutionWarn    = "WARN"
	ResolutionSuspend = "SUSPEND"
	ResolutionBan     = "BAN"
)

// Reasons of an auto-hide.
const (
	AutoHideUnderage = "underage"
	AutoHideReports  = "reports"
)

// Limits is the one config of every hard rate limit (SAF-39).
type Limits struct {
	ReportsPerDay int
}

// RateLimits is RATE_LIMITS of the safety spec (SAF-39).
var RateLimits = Limits{ReportsPerDay: 10}

// Rules are the numbers of the safety spec that are not rate limits.
var Rules = struct {
	// ReportMergeWindow: a repeat report inside it joins the open one (SAF-11).
	ReportMergeWindow time.Duration
	// EvidenceMessages are copied into a snapshot (SAF-12).
	EvidenceMessages int
	DetailsMax       int
	// AutoHideReporters distinct reporters within AutoHideWindow hide a profile (SAF-18).
	AutoHideReporters int
	AutoHideWindow    time.Duration
	// LowTrustDismissed reports dismissed as not_a_violation within LowTrustWindow (SAF-17).
	LowTrustDismissed int
	LowTrustWindow    time.Duration
}{
	ReportMergeWindow: 30 * Day, EvidenceMessages: 50, DetailsMax: 500,
	AutoHideReporters: 3, AutoHideWindow: 30 * Day,
	LowTrustDismissed: 5, LowTrustWindow: 30 * Day,
}
