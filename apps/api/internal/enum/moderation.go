// Code mirrored from packages/core/src/enums/moderation.enum.ts; keep the values in sync.

package enum

// PhotoReviewKind mirrors PhotoReviewKind (packages/core enums/moderation.enum.ts).
//
// What a `PhotoReview` screens (MOD-3, MOD-11, MOD-71).
type PhotoReviewKind string

// PhotoReviewKind values.
const (
	PhotoReviewKindProfile PhotoReviewKind = "PROFILE"
	PhotoReviewKindChat    PhotoReviewKind = "CHAT"
	PhotoReviewKindVideo   PhotoReviewKind = "VIDEO"
)

// PhotoReviewKindValues lists every PhotoReviewKind.
var PhotoReviewKindValues = []PhotoReviewKind{PhotoReviewKindProfile, PhotoReviewKindChat, PhotoReviewKindVideo}

// PhotoReviewStatus mirrors PhotoReviewStatus (packages/core enums/moderation.enum.ts).
//
// Queue state of one screening; the photo's public status stays `PENDING` while `NEEDS_REVIEW` (PRO-24).
type PhotoReviewStatus string

// PhotoReviewStatus values.
const (
	PhotoReviewStatusScreening   PhotoReviewStatus = "SCREENING"
	PhotoReviewStatusNeedsReview PhotoReviewStatus = "NEEDS_REVIEW"
	PhotoReviewStatusApproved    PhotoReviewStatus = "APPROVED"
	PhotoReviewStatusRejected    PhotoReviewStatus = "REJECTED"
)

// PhotoReviewStatusValues lists every PhotoReviewStatus.
var PhotoReviewStatusValues = []PhotoReviewStatus{PhotoReviewStatusScreening, PhotoReviewStatusNeedsReview, PhotoReviewStatusApproved, PhotoReviewStatusRejected}

// ModerationDecision mirrors ModerationDecision (packages/core enums/moderation.enum.ts).
//
// A moderator's decision on a queued photo or verification request.
type ModerationDecision string

// ModerationDecision values.
const (
	ModerationDecisionApprove ModerationDecision = "APPROVE"
	ModerationDecisionReject  ModerationDecision = "REJECT"
)

// ModerationDecisionValues lists every ModerationDecision.
var ModerationDecisionValues = []ModerationDecision{ModerationDecisionApprove, ModerationDecisionReject}

// ModerationActionType mirrors ModerationActionType (packages/core enums/moderation.enum.ts).
//
// moderation.md Actions. `dismiss`, `approve_photo` and `reject_photo` are
// queue decisions, not sanctions. `CLEAR_CONTENT` blanks one profile text field.
type ModerationActionType string

// ModerationActionType values.
const (
	ModerationActionTypeWarn         ModerationActionType = "WARN"
	ModerationActionTypeSuspend      ModerationActionType = "SUSPEND"
	ModerationActionTypeBan          ModerationActionType = "BAN"
	ModerationActionTypeRestore      ModerationActionType = "RESTORE"
	ModerationActionTypeClearContent ModerationActionType = "CLEAR_CONTENT"
)

// ModerationActionTypeValues lists every ModerationActionType.
var ModerationActionTypeValues = []ModerationActionType{ModerationActionTypeWarn, ModerationActionTypeSuspend, ModerationActionTypeBan, ModerationActionTypeRestore, ModerationActionTypeClearContent}

// ClearableField mirrors ClearableField (packages/core enums/moderation.enum.ts).
//
// `clear_content`: the profile text fields a moderator can blank.
type ClearableField string

// ClearableField values.
const (
	ClearableFieldBio      ClearableField = "BIO"
	ClearableFieldJobTitle ClearableField = "JOB_TITLE"
	ClearableFieldCompany  ClearableField = "COMPANY"
	ClearableFieldSchool   ClearableField = "SCHOOL"
	ClearableFieldPrompts  ClearableField = "PROMPTS"
)

// ClearableFieldValues lists every ClearableField.
var ClearableFieldValues = []ClearableField{ClearableFieldBio, ClearableFieldJobTitle, ClearableFieldCompany, ClearableFieldSchool, ClearableFieldPrompts}

// QueueItemType mirrors QueueItemType (packages/core enums/moderation.enum.ts).
//
// MOD-12: what a claim holds.
type QueueItemType string

// QueueItemType values.
const (
	QueueItemTypePhoto        QueueItemType = "PHOTO"
	QueueItemTypeReport       QueueItemType = "REPORT"
	QueueItemTypeVerification QueueItemType = "VERIFICATION"
)

// QueueItemTypeValues lists every QueueItemType.
var QueueItemTypeValues = []QueueItemType{QueueItemTypePhoto, QueueItemTypeReport, QueueItemTypeVerification}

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

// VerificationPose mirrors VerificationPose (packages/core enums/moderation.enum.ts).
//
// MOD-60: the poses a selfie can ask for; the apps label each in EN and VI.
type VerificationPose string

// VerificationPose values.
const (
	VerificationPosePeaceSign   VerificationPose = "PEACE_SIGN"
	VerificationPoseThumbsUp    VerificationPose = "THUMBS_UP"
	VerificationPoseHandOnChin  VerificationPose = "HAND_ON_CHIN"
	VerificationPoseWave        VerificationPose = "WAVE"
	VerificationPoseTouchNose   VerificationPose = "TOUCH_NOSE"
	VerificationPoseCoverOneEye VerificationPose = "COVER_ONE_EYE"
)

// VerificationPoseValues lists every VerificationPose.
var VerificationPoseValues = []VerificationPose{VerificationPosePeaceSign, VerificationPoseThumbsUp, VerificationPoseHandOnChin, VerificationPoseWave, VerificationPoseTouchNose, VerificationPoseCoverOneEye}

// MemberVerificationStatus mirrors MemberVerificationStatus (packages/core enums/moderation.enum.ts).
type MemberVerificationStatus string

// MemberVerificationStatus values.
const (
	MemberVerificationStatusNone     MemberVerificationStatus = "NONE"
	MemberVerificationStatusPending  MemberVerificationStatus = "PENDING"
	MemberVerificationStatusApproved MemberVerificationStatus = "APPROVED"
	MemberVerificationStatusRejected MemberVerificationStatus = "REJECTED"
)

// MemberVerificationStatusValues lists every MemberVerificationStatus.
var MemberVerificationStatusValues = []MemberVerificationStatus{MemberVerificationStatusNone, MemberVerificationStatusPending, MemberVerificationStatusApproved, MemberVerificationStatusRejected}

// VerificationMethod mirrors VerificationMethod (packages/core enums/moderation.enum.ts).
type VerificationMethod string

// VerificationMethod values.
const (
	VerificationMethodManual    VerificationMethod = "MANUAL"
	VerificationMethodAutomatic VerificationMethod = "AUTOMATIC"
)

// VerificationMethodValues lists every VerificationMethod.
var VerificationMethodValues = []VerificationMethod{VerificationMethodManual, VerificationMethodAutomatic}
