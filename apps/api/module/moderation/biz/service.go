// Package biz holds the moderation use cases: photo and video screening, the moderator queues,
// sanctions, the ban list, appeals and selfie verification (moderation.md).
package biz

import (
	"context"
	"encoding/json"
	"log/slog"
	"time"

	"api/common/clock"
	"api/common/reqctx"
	"api/component/audit"
	"api/component/cache"
	"api/component/faceverify"
	"api/component/imageproc"
	"api/component/mailer/templates"
	"api/component/pubsub"
	"api/component/queue"
	"api/component/ratelimit"
	"api/component/screening"
	"api/internal/enum"
	"api/module/moderation/model"
	photosport "api/module/photos/port"
)

// Store is the moderation storage. InTx runs fn in one transaction (common/dbtx): every Store call, and
// every call to another module, made with the ctx fn receives joins it.
type Store interface {
	indexStore
	InTx(ctx context.Context, fn func(ctx context.Context) error) error

	// Claims (MOD-12).
	TakeClaim(ctx context.Context, itemType enum.QueueItemType, itemID, moderatorID string, expires, now time.Time) (bool, error)
	ReleaseClaim(ctx context.Context, itemType enum.QueueItemType, itemID, moderatorID string) error
	DropClaims(ctx context.Context, itemType enum.QueueItemType, itemIDs []string) error
	LiveClaims(ctx context.Context, itemType enum.QueueItemType, itemIDs []string, now time.Time) ([]model.Claim, error)
	CountLiveClaims(ctx context.Context, moderatorID string, now time.Time) (int, error)
	SweepClaims(ctx context.Context, now time.Time) error
	// ItemState is the open state of a queue item: exists, open.
	ItemState(ctx context.Context, itemType enum.QueueItemType, itemID string) (exists, open bool, err error)
	// StaffEmails are the emails of staff accounts (moderators carry no name).
	StaffEmails(ctx context.Context, ids []string) (map[string]string, error)

	// Actions and notices.
	CreateAction(ctx context.Context, a *model.Action) error
	ActionByID(ctx context.Context, id string) (*model.Action, error)
	ActionsOf(ctx context.Context, userID string, limit int) ([]model.Action, error)
	Notices(ctx context.Context, userID string) ([]model.Action, error)
	Acknowledge(ctx context.Context, userID, actionID string, at time.Time) error
	LatestAction(ctx context.Context, userID string, typ enum.ModerationActionType) (*model.Action, error)
	LatestSuspension(ctx context.Context, userID string) (*model.Action, error)
	// ResolveAutoHide closes the member's open AUTO_HIDDEN flag with the resolution.
	ResolveAutoHide(ctx context.Context, userID, resolution string, at time.Time) error
	// ClearField blanks a profile text field (or all prompt answers) and returns the old value.
	ClearField(ctx context.Context, userID string, field enum.ClearableField) (*string, error)
	CountActionsBetween(ctx context.Context, typ enum.ModerationActionType, start, end time.Time) (int, error)
	CountReportsBetween(ctx context.Context, start, end time.Time) (int, error)
	FlagsOf(ctx context.Context, userID string, limit int) ([]model.Flag, error)

	// Ban list (ACC-70).
	InsertBanEntries(ctx context.Context, rows []model.BanEntry) (int, error)
	DeleteBanEntriesOfBans(ctx context.Context, userID string) (int, error)
	FindBanEntry(ctx context.Context, hashes []string) (*model.BanEntry, error)
	BanEntries(ctx context.Context, after *time.Time, afterID string, limit int) ([]model.BanEntry, error)
	BanEntryByHash(ctx context.Context, hash string) (*model.BanEntry, error)
	BanEntryByID(ctx context.Context, id string) (*model.BanEntry, error)
	DeleteBanEntry(ctx context.Context, id string) error
	CountBanEntriesOfAction(ctx context.Context, actionIDs []string) (map[string]int, error)

	// Appeals (MOD-80..90).
	CreateAppeal(ctx context.Context, a *model.Appeal) (bool, error)
	AppealByID(ctx context.Context, id string) (*model.Appeal, error)
	AppealByAction(ctx context.Context, actionID string) (*model.Appeal, error)
	AppealsByStatus(ctx context.Context, status enum.AppealStatus, offset, limit int) ([]model.Appeal, error)
	// DecideAppeal closes a PENDING appeal; false when someone decided it first.
	DecideAppeal(ctx context.Context, id string, status enum.AppealStatus, note, actorID string, at time.Time) (bool, error)
	ReportsAbout(ctx context.Context, userID string, limit int) ([]model.Report, error)
	// ReportsBy are the reports a member filed, newest first.
	ReportsBy(ctx context.Context, userID string, limit int) ([]model.Report, error)
	// PhotoReviewsOf are the screenings of a member's profile photos, newest first.
	PhotoReviewsOf(ctx context.Context, userID string) ([]model.PhotoReview, error)
	EvidenceCounts(ctx context.Context, reportIDs []string) (map[string]int, error)

	// Reports and flags queues (written by safety).
	ReportQueue(ctx context.Context, statuses []enum.ReportStatus, reason string, offset, limit int) ([]model.Report, error)
	ReportByID(ctx context.Context, id string) (*model.Report, error)
	ReportsByID(ctx context.Context, ids []string) ([]model.Report, error)
	ReportsOfTarget(ctx context.Context, reportedID, exceptID string, limit int) ([]model.Report, error)
	ReportSnapshots(ctx context.Context, reportID string) ([]model.ReportSnapshot, error)
	OpenReportsOfTarget(ctx context.Context, reportedID string) ([]model.Report, error)
	CloseReports(ctx context.Context, ids []string, status enum.ReportStatus, resolution, actorID string, at time.Time) error
	CloseReport(ctx context.Context, id string, status enum.ReportStatus, resolution, actorID string, at time.Time) (bool, error)
	CountOpenReports(ctx context.Context, reportedID string) (int, error)
	// TargetStats are, by member id, the open-report count and whether an AUTO_HIDDEN flag is open.
	TargetStats(ctx context.Context, ids []string) (map[string]TargetStat, error)
	Counts(ctx context.Context) (Counts, error)
	Flags(ctx context.Context, typ enum.UserFlagType, offset, limit int) ([]model.Flag, error)
	FlagByID(ctx context.Context, id string) (*model.Flag, error)
	ResolveFlag(ctx context.Context, id, resolution string, at time.Time) error

	// Photo reviews (MOD-3..11).
	CreateReview(ctx context.Context, r *model.PhotoReview) error
	ReviewByID(ctx context.Context, id string) (*model.PhotoReview, error)
	UpdateReview(ctx context.Context, r *model.PhotoReview) error
	NeedsReview(ctx context.Context, offset, limit int) ([]model.PhotoReview, error)
	RejectedCountByOwner(ctx context.Context, ownerIDs []string) (map[string]int, error)
	RejectedHashes(ctx context.Context, userID, exceptID string, limit int) ([]string, error)
	AutoRejectionsSince(ctx context.Context, userID string, since time.Time) (int, error)
	StuckScreenings(ctx context.Context, before time.Time, limit int) ([]model.PhotoReview, error)
	PendingWithoutReview(ctx context.Context, before time.Time, limit int) ([]UnscreenedMedia, error)
	ApprovedMedia(ctx context.Context, userID string) ([]UnscreenedMedia, error)
	RejectedDue(ctx context.Context, before time.Time, limit int) ([]model.PhotoReview, error)
	// MainPhoto reports a live photo at position 0.
	IsMainPhoto(ctx context.Context, photoID string) (bool, error)
	// SetMediaStatus sets the moderation status of a live photo or video.
	SetMediaStatus(ctx context.Context, rev *model.PhotoReview, status enum.PhotoModerationStatus, reason *string, at time.Time) (previous string, err error)
	// RewriteOriginal updates the type, size and dimensions of a photo after its original was rewritten.
	RewriteOriginal(ctx context.Context, photoID, key, contentType string, size, width, height int) error

	// Verification (MOD-60..69).
	CreateVerification(ctx context.Context, v *model.Verification) error
	VerificationByID(ctx context.Context, id string) (*model.Verification, error)
	OwnedVerification(ctx context.Context, userID, id string) (*model.Verification, error)
	UpdateVerification(ctx context.Context, v *model.Verification) error
	DeleteStartedVerifications(ctx context.Context, userID string, before *time.Time) error
	PendingVerification(ctx context.Context, userID string) (*model.Verification, error)
	LatestVerification(ctx context.Context, userID string) (*model.Verification, error)
	RejectedVerificationsSince(ctx context.Context, userID string, since time.Time) (int, error)
	RejectedVerifications(ctx context.Context, userIDs []string) (map[string]int, error)
	PendingVerifications(ctx context.Context, offset, limit int) ([]model.Verification, error)
	// DecideVerification moves a PENDING request to APPROVED / REJECTED; false when decided first.
	DecideVerification(ctx context.Context, v *model.Verification, approve bool, at time.Time) (bool, error)
	SelfiesDue(ctx context.Context, before time.Time, limit int) ([]model.Verification, error)
	VerificationsOf(ctx context.Context, userID string) ([]model.Verification, error)
	DeleteVerificationsOf(ctx context.Context, userID string) error
	ProfileBadge(ctx context.Context, userID string) (verifiedAt *time.Time, photoIDs []string, err error)
	// ApprovedPhotos are the member's live APPROVED photos by id, in position order.
	ApprovedPhotos(ctx context.Context, ids []string) ([]MediaRef, error)
	ApprovedPhotosOf(ctx context.Context, userID string) ([]MediaRef, error)
	MainApprovedPhoto(ctx context.Context, userID string) (string, error)
	SetVerified(ctx context.Context, userID string, at time.Time, photoIDs []string) error
}

// TargetStat is what the report queue shows of a reported member.
type TargetStat struct {
	OpenReports int
	AutoHidden  bool
}

// Counts are the numbers of MOD-92.
type Counts struct {
	ReportsByStatus             map[enum.ReportStatus]int
	AutoHidden                  int
	PendingPhotos               int
	OldestOpenReportAt          *time.Time
	OldestPendingPhotoAt        *time.Time
	OpenFlags                   int
	PendingVerifications        int
	OldestPendingVerificationAt *time.Time
	PendingAppeals              int
}

// MediaRef is a stored image of a member.
type MediaRef struct {
	ID       string
	Key      string
	Bucket   string
	Position int
}

// UnscreenedMedia is a photo or video to hand to a screening.
type UnscreenedMedia struct {
	Kind   enum.PhotoReviewKind
	UserID string
	Photo  string
	Video  string
	// Message is the chat message of a chat photo.
	Message string
	Key     string
	Bucket  string
}

// AccountState is what moderation reads of a member account.
type AccountState struct {
	Exists              bool
	Status              enum.MemberStatus
	SuspendedUntil      *time.Time
	OnboardingCompleted bool
	FirstName           *string
	Name                *string
	Email               string
	Locale              string
}

// IdentityValue is one identity of a member the ban list hashes: Value is the canonical email,
// E.164 phone or `google:<sub>` / `apple:<sub>` (ACC-70).
type IdentityValue struct {
	Kind  string
	Value string
}

// Accounts is what moderation asks of the users and auth modules.
type Accounts interface {
	States(ctx context.Context, ids []string) (map[string]AccountState, error)
	// SetStatus writes the status and suspended-until; a member pending deletion keeps it in the
	// status kept for restore (ACC-62).
	SetStatus(ctx context.Context, userID string, status enum.MemberStatus, suspendedUntil *time.Time) error
	RevokeSessions(ctx context.Context, userID string) error
	// EndMatches ends every match of a banned member (MAT-33).
	EndMatches(ctx context.Context, userID string) error
	IdentityValues(ctx context.Context, userID string) ([]IdentityValue, error)
	// ExpiredSuspensions lists members whose suspension ran out.
	ExpiredSuspensions(ctx context.Context, now time.Time, limit int) ([]string, error)
}

// Chats is what moderation asks of the chats module.
type Chats interface {
	// ResolvePhoto shows (approved) or removes a chat photo after screening (MOD-11).
	ResolvePhoto(ctx context.Context, messageID string, approved bool) error
}

// Objects reads, writes and copies whole objects of the bucket.
type Objects interface {
	Get(ctx context.Context, key string) ([]byte, error)
	Put(ctx context.Context, key string, data []byte, contentType string) error
	Copy(ctx context.Context, srcKey, dstKey string) error
}

// Signer is the part of the upload provider moderation uses.
type Signer interface {
	PresignGet(ctx context.Context, key string, ttl time.Duration) (string, error)
	Delete(ctx context.Context, key string) error
}

// Photos is the photos module (its port Adapter).
type Photos interface {
	NormalizeOriginal(ctx context.Context, data []byte) (photosport.NormalizedImage, error)
	RemoveRejected(ctx context.Context, photoID string) (bool, error)
	RemoveRejectedVideo(ctx context.Context, videoID string) (bool, error)
	CompactPositions(ctx context.Context, userID string) error
}

// Flags raises a user flag (the safety module's port).
type Flags interface {
	RaiseFlag(ctx context.Context, userID string, typ enum.UserFlagType, p enum.ModerationPriority, details map[string]any) error
}

// Mailer sends a templated mail.
type Mailer interface {
	Send(ctx context.Context, template, to string, data templates.Data, opts ...templates.Option) error
}

// UploadSlot is a PENDING file and where the client PUTs it.
type UploadSlot struct {
	FileID    string
	URL       string
	ExpiresAt time.Time
}

// UploadedFile is a confirmed upload: the object exists with the declared size and type.
type UploadedFile struct {
	ID     string
	Key    string
	Bucket string
}

// Files is what moderation asks of the files module for the selfie of a verification.
type Files interface {
	// Presign makes a private VERIFICATION_SELFIE slot.
	Presign(ctx context.Context, userID, contentType string, size int) (UploadSlot, error)
	Confirm(ctx context.Context, fileID, userID string) (UploadedFile, error)
	// Attach claims a confirmed upload; false when it is not the member's or not UPLOADED.
	Attach(ctx context.Context, fileID, userID string) (bool, error)
	// Release hands an attached file back to the orphan cleanup, which deletes the object.
	Release(ctx context.Context, fileID string) error
}

// Config is the moderation part of the environment.
type Config struct {
	// BanListSecret is the HMAC key of the ban list (BAN_LIST_SECRET), never changed.
	BanListSecret string
	RejectAt      float64
	ReviewAt      float64
	RejectLabels  []string
	AutoApprove   bool
	AutoApproveAt float64
	PublicWebURL  string
}

// Deps are the collaborators of Service.
type Deps struct {
	Store    Store
	Accounts Accounts
	Chats    Chats
	Objects  Objects
	Signer   Signer
	Photos   Photos
	Flags    Flags
	Files    Files
	Mail     Mailer
	Images   imageproc.Processor
	Photo    screening.Photo
	Video    screening.Video
	Faces    faceverify.Verifier
	Jobs     queue.Enqueuer
	PubSub   pubsub.PubSub
	Audit    audit.Writer
	Cache    cache.Cache
	Limiter  ratelimit.Limiter
	Clock    clock.Clock
	Log      *slog.Logger
	Config   Config
}

// Service holds every moderation use case.
type Service struct{ Deps }

// New returns the service.
func New(d Deps) *Service { return &Service{Deps: d} }

// publish sends a domain event after commit (ENG-91); a failure is logged.
func (s *Service) publish(ctx context.Context, topic string, payload any) {
	raw, err := json.Marshal(payload)
	if err == nil {
		err = s.PubSub.Publish(ctx, topic, raw)
	}
	if err != nil {
		s.Log.WarnContext(ctx, "moderation: publishing an event failed", "topic", topic, "err", err)
	}
}

// Audit entity types and actions of this module (the admin audit vocabulary).
const (
	entityUser         = "User"
	entityReport       = "Report"
	entityUserFlag     = "UserFlag"
	entityPhoto        = "Photo"
	entityVerification = "Verification"
	entityBanEntry     = "BanEntry"
	entityAppeal       = "Appeal"

	actionReportResolve  = "report.resolve"
	actionFlagDismiss    = "flag.dismiss"
	actionPhotoApprove   = "photo.approve"
	actionPhotoReject    = "photo.reject"
	actionVerifyApprove  = "verification.approve"
	actionVerifyReject   = "verification.reject"
	actionEvidenceView   = "evidence.view"
	actionBanListAdd     = "ban_list.add"
	actionBanListRemove  = "ban_list.remove"
	actionAppealUphold   = "appeal.uphold"
	actionAppealOverturn = "appeal.overturn"
)

var actionAudit = map[enum.ModerationActionType]string{
	enum.ModerationActionTypeWarn:         "user.warn",
	enum.ModerationActionTypeSuspend:      "user.suspend",
	enum.ModerationActionTypeBan:          "user.ban",
	enum.ModerationActionTypeRestore:      "user.restore",
	enum.ModerationActionTypeClearContent: "user.clear_content",
}

// auditEvent is one admin audit entry; ActorID empty is the system (MOD-32).
type auditEvent struct {
	Actor, Action, Entity, EntityID, Target string
	Before, After                           any
}

// record writes the audit entry of a decision. The entry is appended after the decision
// committed (the audit writer owns its connection); a failure is logged and returned.
func (s *Service) record(ctx context.Context, e auditEvent) error {
	c := reqctx.ClientFrom(ctx)
	err := s.Audit.Write(ctx, audit.Event{
		ActorID: e.Actor, Action: e.Action, EntityType: e.Entity, EntityID: e.EntityID, TargetUserID: e.Target,
		RequestID: reqctx.RequestID(ctx), BeforeState: e.Before, AfterState: e.After,
		ActorIP: c.IP, UserAgent: c.UserAgent, CreatedAt: s.Clock.Now(),
	})
	if err != nil {
		s.Log.ErrorContext(ctx, "moderation: audit entry failed", "action", e.Action, "entity", e.EntityID, "err", err)
	}
	return err
}
