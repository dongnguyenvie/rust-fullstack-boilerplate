package http

import (
	"encoding/json"
	"time"

	"api/common/paging"
	"api/component/screening"
	"api/internal/enum"
	"api/module/moderation/biz"
	screeningbiz "api/module/moderation/screening/biz"
	verificationbiz "api/module/moderation/verification/biz"
)

// PhotoItem is a screening in the photo queue (MOD-14, MOD-74).
type PhotoItem struct {
	ID              string                  `json:"id"`
	Kind            enum.PhotoReviewKind    `json:"kind" enum:"PROFILE,CHAT,VIDEO"`
	Status          enum.PhotoReviewStatus  `json:"status" enum:"SCREENING,NEEDS_REVIEW,APPROVED,REJECTED"`
	Priority        enum.ModerationPriority `json:"priority" enum:"NORMAL,URGENT"`
	PhotoID         *string                 `json:"photoId"`
	MessageID       *string                 `json:"messageId"`
	VideoID         *string                 `json:"videoId"`
	UserID          string                  `json:"userId"`
	Provider        string                  `json:"provider"`
	Labels          []screening.Label       `json:"labels"`
	TopConfidence   *float64                `json:"topConfidence"`
	Reason          *string                 `json:"reason"`
	FaceCount       *int                    `json:"faceCount"`
	ImageURL        string                  `json:"imageUrl" doc:"Signed URL; the clip for kind VIDEO"`
	OwnerRejections int                     `json:"ownerRejections"`
	ReviewedBy      *string                 `json:"reviewedBy"`
	ReviewedAt      *time.Time              `json:"reviewedAt"`
	CreatedAt       time.Time               `json:"createdAt"`
	Claim           *Claim                  `json:"claim"`
}

func photoItemOf(v screeningbiz.PhotoView) PhotoItem {
	return PhotoItem{
		ID: v.ID, Kind: v.Kind, Status: v.Status, Priority: v.Priority, PhotoID: v.PhotoID, MessageID: v.MessageID, VideoID: v.VideoID,
		UserID: v.UserID, Provider: v.Provider, Labels: v.Labels, TopConfidence: v.TopConfidence, Reason: v.Reason, FaceCount: v.FaceCount,
		ImageURL: v.ImageURL, OwnerRejections: v.OwnerRejections, ReviewedBy: v.ReviewedBy, ReviewedAt: v.ReviewedAt, CreatedAt: v.CreatedAt,
		Claim: claimPtrOf(v.Claim),
	}
}

// MyVerification is the member's state (MOD-63).
type MyVerification struct {
	Status       enum.MemberVerificationStatus `json:"status" enum:"NONE,PENDING,APPROVED,REJECTED"`
	Badge        bool                          `json:"badge" doc:"The badge shows on the card right now (PRO-131)"`
	VerifiedAt   *time.Time                    `json:"verifiedAt"`
	Reason       *string                       `json:"reason" doc:"Reason key of the last rejection while it is the latest outcome"`
	AttemptsLeft int                           `json:"attemptsLeft"`
}

// VerificationOutput is the body of myVerification and submitVerification.
type VerificationOutput struct {
	Verification MyVerification `json:"verification"`
}

func verificationOutputOf(v verificationbiz.VerificationState) VerificationOutput {
	return VerificationOutput{Verification: MyVerification{
		Status: v.Status, Badge: v.Badge, VerifiedAt: v.VerifiedAt, Reason: v.Reason, AttemptsLeft: v.AttemptsLeft,
	}}
}

// VerificationPhoto is a reference photo shown next to the selfie.
type VerificationPhoto struct {
	ID  string `json:"id"`
	URL string `json:"url"`
}

// VerificationItem is a request in the admin queue (MOD-64).
type VerificationItem struct {
	ID                 string                   `json:"id"`
	UserID             string                   `json:"userId"`
	UserName           *string                  `json:"userName"`
	Pose               enum.VerificationPose    `json:"pose" enum:"PEACE_SIGN,THUMBS_UP,HAND_ON_CHIN,WAVE,TOUCH_NOSE,COVER_ONE_EYE"`
	SelfieURL          *string                  `json:"selfieUrl"`
	Photos             []VerificationPhoto      `json:"photos"`
	PreviousRejections int                      `json:"previousRejections"`
	Provider           *string                  `json:"provider"`
	Similarity         *float64                 `json:"similarity"`
	Method             *enum.VerificationMethod `json:"method" enum:"MANUAL,AUTOMATIC"`
	Status             string                   `json:"status"`
	Reason             *string                  `json:"reason"`
	SubmittedAt        *time.Time               `json:"submittedAt"`
	DecidedAt          *time.Time               `json:"decidedAt"`
	Claim              *Claim                   `json:"claim"`
}

func verificationItemOf(v verificationbiz.RequestView) VerificationItem {
	photos := make([]VerificationPhoto, len(v.Photos))
	for i, p := range v.Photos {
		photos[i] = VerificationPhoto{ID: p.ID, URL: p.URL}
	}
	return VerificationItem{
		ID: v.ID, UserID: v.UserID, UserName: v.UserName, Pose: v.Pose, SelfieURL: v.SelfieURL, Photos: photos,
		PreviousRejections: v.PreviousRejections, Provider: v.Provider, Similarity: v.Similarity, Method: v.Method,
		Status: v.Status, Reason: v.Reason, SubmittedAt: v.SubmittedAt, DecidedAt: v.DecidedAt, Claim: claimPtrOf(v.Claim),
	}
}

// mapPage maps the rows of a use case's page to their wire struct.
func mapPage[T, W any](p paging.Page[T], of func(T) W) paging.Page[W] {
	out := paging.Page[W]{Data: make([]W, len(p.Data)), PageInfo: p.PageInfo}
	for i, v := range p.Data {
		out.Data[i] = of(v)
	}
	return out
}

// ModerationOKOutput is the body of operations that answer {ok}.
type ModerationOKOutput struct {
	OK bool `json:"ok"`
}

type idPath struct {
	ID string `path:"id" format:"uuid"`
}

type userPath struct {
	UserID string `path:"userId" format:"uuid"`
}

// Claim is a moderator's hold on a queue item (MOD-12).
type Claim struct {
	ItemType      enum.QueueItemType `json:"itemType" enum:"PHOTO,REPORT,VERIFICATION"`
	ItemID        string             `json:"itemId"`
	ModeratorID   string             `json:"moderatorId"`
	ModeratorName string             `json:"moderatorName" doc:"The staff account's email: admin accounts carry no name"`
	ClaimedAt     time.Time          `json:"claimedAt"`
	ExpiresAt     time.Time          `json:"expiresAt"`
}

func claimOf(c biz.Claim) Claim {
	return Claim{ItemType: c.ItemType, ItemID: c.ItemID, ModeratorID: c.ModeratorID, ModeratorName: c.ModeratorName, ClaimedAt: c.ClaimedAt, ExpiresAt: c.ExpiresAt}
}

func claimPtrOf(c *biz.Claim) *Claim {
	if c == nil {
		return nil
	}
	w := claimOf(*c)
	return &w
}

// Action is a moderation action as the console shows it.
type Action struct {
	ID             string                    `json:"id"`
	UserID         string                    `json:"userId"`
	Type           enum.ModerationActionType `json:"type" enum:"WARN,SUSPEND,BAN,RESTORE,CLEAR_CONTENT"`
	Field          *enum.ClearableField      `json:"field" enum:"BIO,JOB_TITLE,COMPANY,SCHOOL,PROMPTS"`
	Reason         string                    `json:"reason"`
	Note           string                    `json:"note"`
	ExpiresAt      *time.Time                `json:"expiresAt"`
	ActorID        *string                   `json:"actorId"`
	ReportID       *string                   `json:"reportId"`
	AcknowledgedAt *time.Time                `json:"acknowledgedAt"`
	CreatedAt      time.Time                 `json:"createdAt"`
}

func actionOf(a biz.Action) Action {
	return Action{ID: a.ID, UserID: a.UserID, Type: a.Type, Field: a.Field, Reason: a.Reason, Note: a.Note, ExpiresAt: a.ExpiresAt,
		ActorID: a.ActorID, ReportID: a.ReportID, AcknowledgedAt: a.AcknowledgedAt, CreatedAt: a.CreatedAt}
}

// ReportItem is a report in the queue (MOD-13..15).
type ReportItem struct {
	ID               string                  `json:"id"`
	ReporterID       string                  `json:"reporterId"`
	ReportedID       string                  `json:"reportedId"`
	Reasons          []string                `json:"reasons"`
	Details          *string                 `json:"details"`
	Context          enum.ReportContext      `json:"context" enum:"PROFILE,CHAT,MATCH,PAST_CONTACT"`
	ConversationID   *string                 `json:"conversationId"`
	Status           enum.ReportStatus       `json:"status" enum:"OPEN,IN_REVIEW,ACTIONED,DISMISSED"`
	Priority         enum.ModerationPriority `json:"priority" enum:"NORMAL,URGENT"`
	LowTrust         bool                    `json:"lowTrust"`
	Resolution       *string                 `json:"resolution"`
	ResolvedBy       *string                 `json:"resolvedBy"`
	ResolvedAt       *time.Time              `json:"resolvedAt"`
	CreatedAt        time.Time               `json:"createdAt"`
	TargetAutoHidden bool                    `json:"targetAutoHidden"`
	TargetOpenReport int                     `json:"targetOpenReports"`
	TargetStatus     string                  `json:"targetStatus"`
	TargetFirstName  *string                 `json:"targetFirstName"`
	Claim            *Claim                  `json:"claim"`
}

func reportItemOf(r biz.ReportItem) ReportItem {
	return ReportItem{ID: r.ID, ReporterID: r.ReporterID, ReportedID: r.ReportedID, Reasons: r.Reasons, Details: r.Details, Context: r.Context,
		ConversationID: r.ConversationID, Status: r.Status, Priority: r.Priority, LowTrust: r.LowTrust, Resolution: r.Resolution, ResolvedBy: r.ResolvedBy,
		ResolvedAt: r.ResolvedAt, CreatedAt: r.CreatedAt, TargetAutoHidden: r.TargetAutoHidden, TargetOpenReport: r.TargetOpenReport,
		TargetStatus: r.TargetStatus, TargetFirstName: r.TargetFirstName, Claim: claimPtrOf(r.Claim)}
}

// FlagItem is an unresolved flag in the queue (MOD-39).
type FlagItem struct {
	ID         string                  `json:"id"`
	UserID     string                  `json:"userId"`
	UserName   *string                 `json:"userName"`
	UserStatus *string                 `json:"userStatus"`
	Type       enum.UserFlagType       `json:"type" enum:"LIKE_EVERYONE,RATE_LIMITED,AUTO_HIDDEN,PHOTO_REJECTIONS,OFFENSIVE_MESSAGES"`
	Priority   enum.ModerationPriority `json:"priority" enum:"NORMAL,URGENT"`
	Details    json.RawMessage         `json:"details" type:"object" nullable:"true"`
	Resolution *string                 `json:"resolution"`
	CreatedAt  time.Time               `json:"createdAt"`
	ResolvedAt *time.Time              `json:"resolvedAt"`
}

func flagItemOf(f biz.FlagItem) FlagItem {
	return FlagItem{ID: f.ID, UserID: f.UserID, UserName: f.UserName, UserStatus: f.UserStatus, Type: f.Type, Priority: f.Priority, Details: f.Details,
		Resolution: f.Resolution, CreatedAt: f.CreatedAt, ResolvedAt: f.ResolvedAt}
}

// AppealReport is a report on the appealing member, shown with the appeal (MOD-84).
type AppealReport struct {
	ID            string            `json:"id"`
	Reasons       []string          `json:"reasons"`
	Details       *string           `json:"details"`
	Status        enum.ReportStatus `json:"status" enum:"OPEN,IN_REVIEW,ACTIONED,DISMISSED"`
	Resolution    *string           `json:"resolution"`
	EvidenceCount int               `json:"evidenceCount"`
	CreatedAt     time.Time         `json:"createdAt"`
}

func appealReportOf(r biz.ReportSummary) AppealReport {
	return AppealReport{ID: r.ID, Reasons: r.Reasons, Details: r.Details, Status: r.Status, Resolution: r.Resolution, EvidenceCount: r.EvidenceCount, CreatedAt: r.CreatedAt}
}

// AppealAction is the original sanction of an appeal.
type AppealAction struct {
	ID         string                    `json:"id"`
	Type       enum.ModerationActionType `json:"type" enum:"BAN,SUSPEND"`
	Reason     string                    `json:"reason"`
	Note       string                    `json:"note"`
	ExpiresAt  *time.Time                `json:"expiresAt"`
	ActorID    *string                   `json:"actorId"`
	ActorName  *string                   `json:"actorName"`
	ReportID   *string                   `json:"reportId"`
	BanEntries int                       `json:"banEntries"`
	CreatedAt  time.Time                 `json:"createdAt"`
}

// AppealItem is an appeal in the admin queue.
type AppealItem struct {
	ID         string            `json:"id"`
	Status     enum.AppealStatus `json:"status" enum:"PENDING,UPHELD,OVERTURNED"`
	Message    string            `json:"message"`
	Locale     string            `json:"locale"`
	UserID     string            `json:"userId"`
	UserName   *string           `json:"userName"`
	UserStatus *string           `json:"userStatus"`
	Action     AppealAction      `json:"action"`
	Reports    []AppealReport    `json:"reports"`
	Note       *string           `json:"note"`
	DecidedBy  *string           `json:"decidedBy"`
	DecidedAt  *time.Time        `json:"decidedAt"`
	CreatedAt  time.Time         `json:"createdAt"`
}

func appealItemOf(a biz.AppealItem) AppealItem {
	x := a.Action
	return AppealItem{ID: a.ID, Status: a.Status, Message: a.Message, Locale: a.Locale, UserID: a.UserID, UserName: a.UserName, UserStatus: a.UserStatus,
		Action: AppealAction{ID: x.ID, Type: x.Type, Reason: x.Reason, Note: x.Note, ExpiresAt: x.ExpiresAt, ActorID: x.ActorID, ActorName: x.ActorName,
			ReportID: x.ReportID, BanEntries: x.BanEntries, CreatedAt: x.CreatedAt},
		Reports: listOf(a.Reports, appealReportOf), Note: a.Note, DecidedBy: a.DecidedBy, DecidedAt: a.DecidedAt, CreatedAt: a.CreatedAt}
}

// BanEntry is a ban-list entry as the console shows it (MOD-21): never the value, only a prefix.
type BanEntry struct {
	ID         string    `json:"id"`
	Kind       string    `json:"kind" enum:"EMAIL,PROVIDER_SUBJECT,PHONE"`
	HashPrefix string    `json:"hashPrefix"`
	Reason     string    `json:"reason"`
	UserID     *string   `json:"userId"`
	ActorID    *string   `json:"actorId"`
	ActorEmail *string   `json:"actorEmail"`
	ActionID   *string   `json:"actionId"`
	CreatedAt  time.Time `json:"createdAt"`
}

func banEntryOf(e biz.BanEntry) BanEntry {
	return BanEntry{ID: e.ID, Kind: e.Kind, HashPrefix: e.HashPrefix, Reason: e.Reason, UserID: e.UserID, ActorID: e.ActorID, ActorEmail: e.ActorEmail, ActionID: e.ActionID, CreatedAt: e.CreatedAt}
}

// sanctionPermission is the permission of each action type (MOD-34, admin.md).
var sanctionPermission = map[enum.ModerationActionType]enum.PermissionKey{
	enum.ModerationActionTypeWarn:         enum.PermissionKeyUserWarn,
	enum.ModerationActionTypeSuspend:      enum.PermissionKeyUserSuspend,
	enum.ModerationActionTypeBan:          enum.PermissionKeyUserBan,
	enum.ModerationActionTypeRestore:      enum.PermissionKeyUserRestore,
	enum.ModerationActionTypeClearContent: enum.PermissionKeyContentClear,
}

// listOf maps a use case's rows to their wire struct; never nil.
func listOf[T, W any](rows []T, of func(T) W) []W {
	out := make([]W, len(rows))
	for i, v := range rows {
		out[i] = of(v)
	}
	return out
}
