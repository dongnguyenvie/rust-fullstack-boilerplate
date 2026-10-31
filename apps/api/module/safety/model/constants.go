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

// MatchEndedBlock is the match ended reason of a block (SAF-4).
const MatchEndedBlock = "BLOCK"

// SwipeLimits are the SAF-24 / SAF-27 swipe windows.
type SwipeLimits struct {
	PerMinute, PerDay, ThrottledPerHour int
}

// MessageLimits are the CHA-30..32 numbers chats reads.
type MessageLimits struct {
	PerMinute, PerConversationPerMinute, PerDay, PhotosPerHour, SpamConversations int
	SpamWindow                                                                    time.Duration
}

// Limits is the one config of every hard rate limit (SAF-39).
type Limits struct {
	Swipes        SwipeLimits
	Messages      MessageLimits
	ReportsPerDay int
}

// RateLimits is RATE_LIMITS of the safety spec (SAF-39).
var RateLimits = Limits{
	Swipes: SwipeLimits{PerMinute: 60, PerDay: 1000, ThrottledPerHour: 20},
	Messages: MessageLimits{
		PerMinute: 30, PerConversationPerMinute: 20, PerDay: 1000, PhotosPerHour: 10,
		SpamConversations: 5, SpamWindow: 10 * time.Minute,
	},
	ReportsPerDay: 10,
}

// Rules are the numbers of the safety spec that are not rate limits.
var Rules = struct {
	// ReportMergeWindow: a repeat report inside it joins the open one (SAF-11).
	ReportMergeWindow time.Duration
	// EvidenceMessages are copied into a snapshot (SAF-12).
	EvidenceMessages int
	DetailsMax       int
	// PastContactWindow and PastContactsMax bound reportableContacts (SAF-13).
	PastContactWindow time.Duration
	PastContactsMax   int
	// AutoHideReporters distinct reporters within AutoHideWindow hide a profile (SAF-18).
	AutoHideReporters int
	AutoHideWindow    time.Duration
	// LowTrustDismissed reports dismissed as not_a_violation within LowTrustWindow (SAF-17).
	LowTrustDismissed int
	LowTrustWindow    time.Duration
	// SAF-26 and SAF-28.
	LikeRatioMinSwipes    int
	LikeRatioWindowSwipes int
	LikeRatioThreshold    float64
	LikeRatioClearWindow  time.Duration
	// CHA-65, CHA-66.
	SentAnywayFlagCount int
	SentAnywayWindow    time.Duration
	SentAnywayKeep      time.Duration
}{
	ReportMergeWindow: 30 * Day, EvidenceMessages: 50, DetailsMax: 500,
	PastContactWindow: 180 * Day, PastContactsMax: 100,
	AutoHideReporters: 3, AutoHideWindow: 30 * Day,
	LowTrustDismissed: 5, LowTrustWindow: 30 * Day,
	LikeRatioMinSwipes: 200, LikeRatioWindowSwipes: 500, LikeRatioThreshold: 0.95, LikeRatioClearWindow: 30 * Day,
	SentAnywayFlagCount: 5, SentAnywayWindow: 7 * Day, SentAnywayKeep: 90 * Day,
}

// LikeRatioCheckEvery is the swipe checkpoint (SAF-38): the swipes module calls CheckLikeRatio.
const LikeRatioCheckEvery = 50

// ContactBlockRules (SAF-49, SAF-50, SAF-54).
const (
	PepperVersion = "1"
	MaxHashes     = 5000
	IndexBatch    = 500
	ContactPhone  = "PHONE"
	ContactEmail  = "EMAIL"
)

// Jobs.
const (
	JobNightlyLikeRatio      = "safety.nightlyLikeRatio"
	ScheduleNightlyLikeRatio = "safety:nightly-like-ratio"
	CronNightlyLikeRatio     = "0 4 * * *"
	JobPurgeSentAnyway       = "safety.purgeSentAnyway"
	SchedulePurgeSentAnyway  = "safety:purge-sent-anyway"
	CronPurgeSentAnyway      = "30 4 * * *"
)
