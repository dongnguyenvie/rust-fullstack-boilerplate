// Code mirrored from packages/core/src/enums/moderation.enum.ts; keep the values in sync.

package enum

// ModerationActionType mirrors ModerationActionType (packages/core enums/moderation.enum.ts).
//
// moderation.md Actions: the sanctions a moderator takes on a member.
type ModerationActionType string

// ModerationActionType values.
const (
	ModerationActionTypeWarn    ModerationActionType = "WARN"
	ModerationActionTypeSuspend ModerationActionType = "SUSPEND"
	ModerationActionTypeBan     ModerationActionType = "BAN"
	ModerationActionTypeRestore ModerationActionType = "RESTORE"
)

// ModerationActionTypeValues lists every ModerationActionType.
var ModerationActionTypeValues = []ModerationActionType{ModerationActionTypeWarn, ModerationActionTypeSuspend, ModerationActionTypeBan, ModerationActionTypeRestore}

// QueueItemType mirrors QueueItemType (packages/core enums/moderation.enum.ts).
//
// MOD-12: what a claim holds.
type QueueItemType string

// QueueItemType values.
const (
	QueueItemTypeReport QueueItemType = "REPORT"
)

// QueueItemTypeValues lists every QueueItemType.
var QueueItemTypeValues = []QueueItemType{QueueItemTypeReport}

// ReportDecision mirrors ReportDecision (packages/core enums/moderation.enum.ts).
type ReportDecision string

// ReportDecision values.
const (
	ReportDecisionDismiss ReportDecision = "DISMISS"
	ReportDecisionAction  ReportDecision = "ACTION"
)

// ReportDecisionValues lists every ReportDecision.
var ReportDecisionValues = []ReportDecision{ReportDecisionDismiss, ReportDecisionAction}

// DismissReason mirrors DismissReason (packages/core enums/moderation.enum.ts).
//
// MOD-15: how a dismissed report is stored.
type DismissReason string

// DismissReason values.
const (
	DismissReasonNotAViolation DismissReason = "NOT_A_VIOLATION"
	DismissReasonNoAction      DismissReason = "NO_ACTION"
)

// DismissReasonValues lists every DismissReason.
var DismissReasonValues = []DismissReason{DismissReasonNotAViolation, DismissReasonNoAction}

// AppealStatus mirrors AppealStatus (packages/core enums/moderation.enum.ts).
//
// MOD-81: what the sign-in refusal says about appealing the sanction.
type AppealStatus string

// AppealStatus values.
const (
	AppealStatusNone        AppealStatus = "NONE"
	AppealStatusPending     AppealStatus = "PENDING"
	AppealStatusUpheld      AppealStatus = "UPHELD"
	AppealStatusOverturned  AppealStatus = "OVERTURNED"
	AppealStatusUnavailable AppealStatus = "UNAVAILABLE"
)

// AppealStatusValues lists every AppealStatus.
var AppealStatusValues = []AppealStatus{AppealStatusNone, AppealStatusPending, AppealStatusUpheld, AppealStatusOverturned, AppealStatusUnavailable}

// AppealDecision mirrors AppealDecision (packages/core enums/moderation.enum.ts).
//
// MOD-85.
type AppealDecision string

// AppealDecision values.
const (
	AppealDecisionUphold   AppealDecision = "UPHOLD"
	AppealDecisionOverturn AppealDecision = "OVERTURN"
)

// AppealDecisionValues lists every AppealDecision.
var AppealDecisionValues = []AppealDecision{AppealDecisionUphold, AppealDecisionOverturn}
