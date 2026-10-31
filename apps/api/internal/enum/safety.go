// Code mirrored from packages/core/src/enums/safety.enum.ts; keep the values in sync.

package enum

// ReportReason mirrors ReportReason (packages/core enums/safety.enum.ts).
//
// safety.md "Reasons". Stored upper-case; the clients map them to the EN / VI labels.
type ReportReason string

// ReportReason values.
const (
	ReportReasonFakeProfile           ReportReason = "FAKE_PROFILE"
	ReportReasonInappropriatePhotos   ReportReason = "INAPPROPRIATE_PHOTOS"
	ReportReasonInappropriateMessages ReportReason = "INAPPROPRIATE_MESSAGES"
	ReportReasonHarassment            ReportReason = "HARASSMENT"
	ReportReasonSpamScam              ReportReason = "SPAM_SCAM"
	ReportReasonUnderage              ReportReason = "UNDERAGE"
	ReportReasonOfflineBehavior       ReportReason = "OFFLINE_BEHAVIOR"
	ReportReasonOther                 ReportReason = "OTHER"
)

// ReportReasonValues lists every ReportReason.
var ReportReasonValues = []ReportReason{ReportReasonFakeProfile, ReportReasonInappropriatePhotos, ReportReasonInappropriateMessages, ReportReasonHarassment, ReportReasonSpamScam, ReportReasonUnderage, ReportReasonOfflineBehavior, ReportReasonOther}

// ReportContext mirrors ReportContext (packages/core enums/safety.enum.ts).
//
// SAF-9: where the report was filed from.
type ReportContext string

// ReportContext values.
const (
	ReportContextProfile ReportContext = "PROFILE"
	ReportContextChat    ReportContext = "CHAT"
)

// ReportContextValues lists every ReportContext.
var ReportContextValues = []ReportContext{ReportContextProfile, ReportContextChat}

// ReportStatus mirrors ReportStatus (packages/core enums/safety.enum.ts).
type ReportStatus string

// ReportStatus values.
const (
	ReportStatusOpen      ReportStatus = "OPEN"
	ReportStatusInReview  ReportStatus = "IN_REVIEW"
	ReportStatusActioned  ReportStatus = "ACTIONED"
	ReportStatusDismissed ReportStatus = "DISMISSED"
)

// ReportStatusValues lists every ReportStatus.
var ReportStatusValues = []ReportStatus{ReportStatusOpen, ReportStatusInReview, ReportStatusActioned, ReportStatusDismissed}

// ReportResolution mirrors ReportResolution (packages/core enums/safety.enum.ts).
//
// MOD-15 / SAF-22: how moderation closed a report.
type ReportResolution string

// ReportResolution values.
const (
	ReportResolutionNotAViolation ReportResolution = "NOT_A_VIOLATION"
	ReportResolutionNoAction      ReportResolution = "NO_ACTION"
	ReportResolutionWarn          ReportResolution = "WARN"
	ReportResolutionSuspend       ReportResolution = "SUSPEND"
	ReportResolutionBan           ReportResolution = "BAN"
	ReportResolutionRestore       ReportResolution = "RESTORE"
	ReportResolutionClearContent  ReportResolution = "CLEAR_CONTENT"
)

// ReportResolutionValues lists every ReportResolution.
var ReportResolutionValues = []ReportResolution{ReportResolutionNotAViolation, ReportResolutionNoAction, ReportResolutionWarn, ReportResolutionSuspend, ReportResolutionBan, ReportResolutionRestore, ReportResolutionClearContent}

// ModerationPriority mirrors ModerationPriority (packages/core enums/safety.enum.ts).
//
// Moderation queue priority (MOD-13).
type ModerationPriority string

// ModerationPriority values.
const (
	ModerationPriorityNormal ModerationPriority = "NORMAL"
	ModerationPriorityUrgent ModerationPriority = "URGENT"
)

// ModerationPriorityValues lists every ModerationPriority.
var ModerationPriorityValues = []ModerationPriority{ModerationPriorityNormal, ModerationPriorityUrgent}

// UserFlagType mirrors UserFlagType (packages/core enums/safety.enum.ts).
//
// Automatic flags for moderators. `RATE_LIMITED` a member who hit a hard cap (the report limit),
// `AUTO_HIDDEN` SAF-18 / SAF-16.
type UserFlagType string

// UserFlagType values.
const (
	UserFlagTypeRateLimited     UserFlagType = "RATE_LIMITED"
	UserFlagTypeAutoHidden      UserFlagType = "AUTO_HIDDEN"
	UserFlagTypePhotoRejections UserFlagType = "PHOTO_REJECTIONS"
)

// UserFlagTypeValues lists every UserFlagType.
var UserFlagTypeValues = []UserFlagType{UserFlagTypeRateLimited, UserFlagTypeAutoHidden, UserFlagTypePhotoRejections}
