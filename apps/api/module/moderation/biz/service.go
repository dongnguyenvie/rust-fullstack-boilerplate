// Package biz holds the moderation use cases the screening and verification sub-folders share
// (claims, the audit entry, offset pages) and, until HF-5.23 splits them, the moderator queues,
// sanctions, the ban list and appeals (moderation.md). The sub-folders import it; it never
// imports them.
package biz

import (
	"context"
	"log/slog"
	"time"

	"api/common/clock"
	"api/common/reqctx"
	"api/component/audit"
	"api/component/cache"
	"api/component/events"
	"api/component/mailer/templates"
	"api/component/queue"
	"api/component/ratelimit"
	"api/internal/enum"
	"api/module/moderation/model"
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

// Signer is the part of the upload provider moderation uses.
type Signer interface {
	PresignGet(ctx context.Context, key string, ttl time.Duration) (string, error)
	Delete(ctx context.Context, key string) error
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

// ProfileFields blanks a profile text field or every prompt answer (the profiles port, MOD-19).
type ProfileFields interface {
	ClearField(ctx context.Context, userID string, field enum.ClearableField) (*string, error)
}

// Config is the moderation part of the environment.
type Config struct {
	// BanListSecret is the HMAC key of the ban list (BAN_LIST_SECRET), never changed.
	BanListSecret string
	PublicWebURL  string
}

// Deps are the collaborators of Service.
type Deps struct {
	Store    Store
	Accounts Accounts
	Profiles ProfileFields
	Signer   Signer
	Mail     Mailer
	Jobs     queue.Enqueuer
	Events   events.Publisher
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

// The audit vocabulary of the sanctions, queues, ban list and appeals (model/constants.go).
const (
	entityUser     = model.AuditEntityUser
	entityReport   = model.AuditEntityReport
	entityUserFlag = model.AuditEntityUserFlag
	entityBanEntry = model.AuditEntityBanEntry
	entityAppeal   = model.AuditEntityAppeal

	actionReportResolve  = model.AuditReportResolve
	actionFlagDismiss    = model.AuditFlagDismiss
	actionEvidenceView   = model.AuditEvidenceView
	actionBanListAdd     = model.AuditBanListAdd
	actionBanListRemove  = model.AuditBanListRemove
	actionAppealUphold   = model.AuditAppealUphold
	actionAppealOverturn = model.AuditAppealOverturn
)

var actionAudit = map[enum.ModerationActionType]string{
	enum.ModerationActionTypeWarn:         "user.warn",
	enum.ModerationActionTypeSuspend:      "user.suspend",
	enum.ModerationActionTypeBan:          "user.ban",
	enum.ModerationActionTypeRestore:      "user.restore",
	enum.ModerationActionTypeClearContent: "user.clear_content",
}

// auditEvent is one admin audit entry; Actor empty is the system (MOD-32).
type auditEvent = model.AuditEntry

// Record writes the audit entry of a decision (the screening and verification sub-folders call it
// too). The entry is appended after the decision committed (the audit writer owns its
// connection); a failure is logged and returned.
func (s *Service) Record(ctx context.Context, e model.AuditEntry) error {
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

func (s *Service) record(ctx context.Context, e auditEvent) error { return s.Record(ctx, e) }
