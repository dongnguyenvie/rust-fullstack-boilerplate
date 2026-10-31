// Package model holds the moderation tables, constants, errors and events (moderation.md).
package model

import (
	"net/http"
	"time"

	"github.com/lib/pq"

	"api/common/apperror"
	"api/internal/enum"
)

// PhotoReview is a row of `photo_reviews`: one screening of a profile photo, chat photo or video.
type PhotoReview struct {
	ID            string                  `gorm:"column:id;primaryKey"`
	Kind          enum.PhotoReviewKind    `gorm:"column:kind"`
	PhotoID       *string                 `gorm:"column:photo_id"`
	VideoID       *string                 `gorm:"column:video_id"`
	MessageID     *string                 `gorm:"column:message_id"`
	UserID        string                  `gorm:"column:user_id"`
	StorageKey    string                  `gorm:"column:storage_key"`
	Bucket        string                  `gorm:"column:bucket"`
	Status        enum.PhotoReviewStatus  `gorm:"column:status"`
	Priority      enum.ModerationPriority `gorm:"column:priority"`
	Provider      string                  `gorm:"column:provider"`
	Labels        *string                 `gorm:"column:labels;type:jsonb"`
	TopConfidence *float64                `gorm:"column:top_confidence"`
	Reason        *string                 `gorm:"column:reason"`
	ReviewedByID  *string                 `gorm:"column:reviewed_by_id"`
	ReviewedAt    *time.Time              `gorm:"column:reviewed_at"`
	Phash         *string                 `gorm:"column:phash"`
	FaceCount     *int                    `gorm:"column:face_count"`
	HeldKey       *string                 `gorm:"column:held_key"`
	HeldBucket    *string                 `gorm:"column:held_bucket"`
	PurgedAt      *time.Time              `gorm:"column:purged_at"`
	CreatedAt     time.Time               `gorm:"column:created_at"`
	UpdatedAt     time.Time               `gorm:"column:updated_at"`
}

// TableName is the table of PhotoReview.
func (PhotoReview) TableName() string { return "photo_reviews" }

// Action is a row of `moderation_actions`: a sanction or content action, kept 5 years (MOD-26).
type Action struct {
	ID             string                    `gorm:"column:id;primaryKey"`
	UserID         string                    `gorm:"column:user_id"`
	Type           enum.ModerationActionType `gorm:"column:type"`
	Field          *enum.ClearableField      `gorm:"column:field"`
	Reason         string                    `gorm:"column:reason"`
	Note           string                    `gorm:"column:note"`
	ExpiresAt      *time.Time                `gorm:"column:expires_at"`
	ActorID        *string                   `gorm:"column:actor_id"`
	ReportID       *string                   `gorm:"column:report_id"`
	AcknowledgedAt *time.Time                `gorm:"column:acknowledged_at"`
	CreatedAt      time.Time                 `gorm:"column:created_at"`
}

// TableName is the table of Action.
func (Action) TableName() string { return "moderation_actions" }

// BanEntry is a row of `ban_entries`: the HMAC hash of one banned identity value (ACC-70).
type BanEntry struct {
	ID        string    `gorm:"column:id;primaryKey"`
	Kind      string    `gorm:"column:kind"`
	ValueHash string    `gorm:"column:value_hash"`
	Reason    string    `gorm:"column:reason"`
	Note      *string   `gorm:"column:note"`
	UserID    *string   `gorm:"column:user_id"`
	ActionID  *string   `gorm:"column:action_id"`
	ActorID   *string   `gorm:"column:actor_id"`
	CreatedAt time.Time `gorm:"column:created_at"`
}

// TableName is the table of BanEntry.
func (BanEntry) TableName() string { return "ban_entries" }

// Appeal is a row of `ban_appeals` (MOD-80..90).
type Appeal struct {
	ID           string            `gorm:"column:id;primaryKey"`
	UserID       string            `gorm:"column:user_id"`
	ActionID     string            `gorm:"column:action_id"`
	SanctionType string            `gorm:"column:sanction_type"`
	Message      string            `gorm:"column:message"`
	Locale       string            `gorm:"column:locale"`
	Status       enum.AppealStatus `gorm:"column:status"`
	Note         *string           `gorm:"column:note"`
	DecidedByID  *string           `gorm:"column:decided_by_id"`
	DecidedAt    *time.Time        `gorm:"column:decided_at"`
	IP           *string           `gorm:"column:ip"`
	CreatedAt    time.Time         `gorm:"column:created_at"`
	UpdatedAt    time.Time         `gorm:"column:updated_at"`
}

// TableName is the table of Appeal.
func (Appeal) TableName() string { return "ban_appeals" }

// Claim is a row of `moderation_claims` (MOD-12).
type Claim struct {
	ID          string    `gorm:"column:id;primaryKey"`
	ItemType    string    `gorm:"column:item_type"`
	ItemID      string    `gorm:"column:item_id"`
	ModeratorID string    `gorm:"column:moderator_id"`
	ExpiresAt   time.Time `gorm:"column:expires_at"`
	CreatedAt   time.Time `gorm:"column:created_at"`
	UpdatedAt   time.Time `gorm:"column:updated_at"`
}

// TableName is the table of Claim.
func (Claim) TableName() string { return "moderation_claims" }

// Verification is a row of `verification_requests` (MOD-60..69).
type Verification struct {
	ID              string         `gorm:"column:id;primaryKey"`
	UserID          string         `gorm:"column:user_id"`
	Pose            string         `gorm:"column:pose"`
	Status          string         `gorm:"column:status"`
	Method          *string        `gorm:"column:method"`
	FileID          *string        `gorm:"column:file_id"`
	StorageKey      *string        `gorm:"column:storage_key"`
	Bucket          *string        `gorm:"column:bucket"`
	PhotoIDs        pq.StringArray `gorm:"column:photo_ids;type:text[]"`
	Provider        *string        `gorm:"column:provider"`
	Similarity      *float64       `gorm:"column:similarity"`
	FaceCount       *int           `gorm:"column:face_count"`
	Reason          *string        `gorm:"column:reason"`
	ReviewedByID    *string        `gorm:"column:reviewed_by_id"`
	SubmittedAt     *time.Time     `gorm:"column:submitted_at"`
	DecidedAt       *time.Time     `gorm:"column:decided_at"`
	SelfieDeletedAt *time.Time     `gorm:"column:selfie_deleted_at"`
	CreatedAt       time.Time      `gorm:"column:created_at"`
	UpdatedAt       time.Time      `gorm:"column:updated_at"`
}

// TableName is the table of Verification.
func (Verification) TableName() string { return "verification_requests" }

// Report is the moderation view of a row of `reports` (safety writes it, the queue closes it).
type Report struct {
	ID             string                  `gorm:"column:id;primaryKey"`
	ReporterID     string                  `gorm:"column:reporter_id"`
	ReportedID     string                  `gorm:"column:reported_id"`
	Reasons        pq.StringArray          `gorm:"column:reasons;type:text[]"`
	Details        *string                 `gorm:"column:details"`
	Context        string                  `gorm:"column:context"`
	ConversationID *string                 `gorm:"column:conversation_id"`
	Status         enum.ReportStatus       `gorm:"column:status"`
	Priority       enum.ModerationPriority `gorm:"column:priority"`
	IsLowTrust     bool                    `gorm:"column:is_low_trust"`
	Resolution     *string                 `gorm:"column:resolution"`
	ResolvedByID   *string                 `gorm:"column:resolved_by_id"`
	ResolvedAt     *time.Time              `gorm:"column:resolved_at"`
	CreatedAt      time.Time               `gorm:"column:created_at"`
	UpdatedAt      time.Time               `gorm:"column:updated_at"`
}

// TableName is the table of Report.
func (Report) TableName() string { return "reports" }

// ReportSnapshot is a row of `report_snapshots`: the evidence of a report, immutable.
type ReportSnapshot struct {
	ID              string    `gorm:"column:id;primaryKey"`
	ReportID        string    `gorm:"column:report_id"`
	ProfileSnapshot *string   `gorm:"column:profile_snapshot;type:jsonb"`
	ChatSnapshot    *string   `gorm:"column:chat_snapshot;type:jsonb"`
	CreatedAt       time.Time `gorm:"column:created_at"`
}

// TableName is the table of ReportSnapshot.
func (ReportSnapshot) TableName() string { return "report_snapshots" }

// Flag is the moderation view of a row of `user_flags` (safety raises it, the queue dismisses it).
type Flag struct {
	ID         string                  `gorm:"column:id;primaryKey"`
	UserID     string                  `gorm:"column:user_id"`
	Type       enum.UserFlagType       `gorm:"column:type"`
	Priority   enum.ModerationPriority `gorm:"column:priority"`
	Details    *string                 `gorm:"column:details;type:jsonb"`
	Resolution *string                 `gorm:"column:resolution"`
	CreatedAt  time.Time               `gorm:"column:created_at"`
	ResolvedAt *time.Time              `gorm:"column:resolved_at"`
	UpdatedAt  time.Time               `gorm:"column:updated_at"`
}

// TableName is the table of Flag.
func (Flag) TableName() string { return "user_flags" }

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

// Jobs of the module.
const (
	JobScreen          = "moderation-screen"
	JobEndSuspension   = "moderation-end-suspension"
	JobSweepScreening  = "moderation-sweep-screening"
	JobSweepSuspension = "moderation-sweep-suspensions"
	JobSweepClaims     = "moderation-sweep-claims"
	JobPurgeRejected   = "moderation-purge-rejected"
	JobPurgeSelfies    = "moderation-purge-selfies"
)

// Topics: those the module publishes (the NestJS event names) and those it consumes.
const (
	TopicPhotoDecided          = "moderation.photoDecided"
	TopicActionTaken           = "moderation.actionTaken"
	TopicVerificationSubmitted = "moderation.verificationSubmitted"
	TopicVerificationDecided   = "moderation.verificationDecided"

	TopicChatPhotoPending = "chats.photoPending"
	TopicReported         = "safety.reported"
	TopicUserPurged       = "users.purged"
)

// PhotoDecided is the payload of TopicPhotoDecided.
type PhotoDecided struct {
	ReviewID  string                 `json:"reviewId"`
	Kind      enum.PhotoReviewKind   `json:"kind"`
	UserID    string                 `json:"userId"`
	PhotoID   *string                `json:"photoId"`
	MessageID *string                `json:"messageId"`
	VideoID   *string                `json:"videoId"`
	Status    enum.PhotoReviewStatus `json:"status"`
	Automatic bool                   `json:"automatic"`
}

// ActionTaken is the payload of TopicActionTaken.
type ActionTaken struct {
	ActionID  string                    `json:"actionId"`
	UserID    string                    `json:"userId"`
	Type      enum.ModerationActionType `json:"type"`
	Reason    string                    `json:"reason"`
	ExpiresAt *time.Time                `json:"expiresAt"`
}

// VerificationDecided is the payload of TopicVerificationDecided (NTF-27).
type VerificationDecided struct {
	RequestID string `json:"requestId"`
	UserID    string `json:"userId"`
	Approved  bool   `json:"approved"`
}

// ChatPhotoPending is the payload of TopicChatPhotoPending (chats, HF-3.3).
type ChatPhotoPending struct {
	MessageID  string `json:"messageId"`
	SenderID   string `json:"senderId"`
	StorageKey string `json:"storageKey"`
	Bucket     string `json:"bucket"`
}

// Reported is the payload of TopicReported (safety).
type Reported struct {
	ReportID   string   `json:"reportId"`
	ReporterID string   `json:"reporterId"`
	ReportedID string   `json:"reportedId"`
	Reasons    []string `json:"reasons"`
}

// UserEvent is the payload of TopicUserPurged.
type UserEvent struct {
	UserID string `json:"userId"`
}

// Errors of the module (packages/core ModerationErrorCode).
var (
	ErrNotFound        = apperror.New(http.StatusNotFound, apperror.CodeNotFound, "")
	ErrNoteRequired    = apperror.New(http.StatusBadRequest, apperror.CodeNoteRequired, "a note of at least 10 characters is required")
	ErrInvalidDuration = apperror.New(http.StatusBadRequest, apperror.CodeInvalidDuration, "a suspension lasts 1 to 90 days")
	ErrActionRequired  = apperror.New(http.StatusBadRequest, apperror.CodeActionRequired, "an action is required")
	ErrAlreadyResolved = apperror.New(http.StatusConflict, apperror.CodeAlreadyResolved, "")
	ErrInvalidTarget   = apperror.New(http.StatusBadRequest, apperror.CodeInvalidTarget, "")
	ErrReasonRequired  = apperror.New(http.StatusBadRequest, apperror.CodeReasonRequired, "a reason is required")
	ErrFieldRequired   = apperror.New(http.StatusBadRequest, apperror.CodeFieldRequired, "the field to clear is required")
	ErrNotEligible     = apperror.New(http.StatusBadRequest, apperror.CodeNotEligible, "")
	ErrAlreadyVerified = apperror.New(http.StatusConflict, apperror.CodeAlreadyVerified, "")
	ErrAlreadyPending  = apperror.New(http.StatusConflict, apperror.CodeAlreadyPending, "")
	ErrNoApprovedPhoto = apperror.New(http.StatusBadRequest, apperror.CodeNoApprovedPhoto, "")
	ErrTooManyAttempts = apperror.New(http.StatusBadRequest, apperror.CodeTooManyAttempts, "")
	ErrUploadMissing   = apperror.New(http.StatusBadRequest, apperror.CodeUploadMissing, "")
	ErrAppealToken     = apperror.New(http.StatusBadRequest, apperror.CodeAppealTokenInvalid, "")
	ErrAlreadyAppealed = apperror.New(http.StatusConflict, apperror.CodeAlreadyAppealed, "")
	ErrMessageLength   = apperror.New(http.StatusBadRequest, apperror.CodeMessageLength, "the message must be 20 to 2000 characters")
)

// ErrClaimed is CLAIMED: another moderator holds the item.
func ErrClaimed(holder string) *apperror.Error {
	return apperror.New(http.StatusConflict, apperror.CodeClaimed, "being reviewed by "+holder)
}
