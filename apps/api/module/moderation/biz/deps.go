// Package biz is the moderation module's queues, sanctions, ban list and appeals (moderation.md),
// one use case per file, and the kernel the screening and verification sub-folders share: the
// claims (MOD-12), the audit entry (Recorder) and the offset pages. The sub-folders import it; it
// never imports them.
package biz

import (
	"context"
	"log/slog"
	"time"

	"api/common/clock"
	"api/component/audit"
	"api/component/cache"
	"api/component/events"
	"api/component/mailer/templates"
	"api/component/queue"
	"api/component/ratelimit"
	"api/internal/enum"
)

// Store is the moderation storage: every use case's store (storage.Store implements it).
type Store interface {
	ClaimsStore
	ClaimItemStore
	ReleaseItemStore
	SweepClaimsStore
	ActStore
	ModerationActionsStore
	NoticesStore
	AcknowledgeNoticeStore
	EndSuspensionStore
	FindBanStore
	BanEntriesStore
	AddBanEntryStore
	RemoveBanEntryStore
	AppealOffersStore
	SubmitAppealStore
	AppealQueueStore
	DecideAppealStore
	ReportCaseStore
	QueueCountsStore
	DayCountsStore
	// gen:store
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

// Config is the moderation part of the environment.
type Config struct {
	// BanListSecret is the HMAC key of the ban list (BAN_LIST_SECRET), never changed.
	BanListSecret string
	PublicWebURL  string
}

// Deps are the components and providers the use cases share.
type Deps struct {
	Clock   clock.Clock
	Log     *slog.Logger
	Events  events.Publisher
	Jobs    queue.Enqueuer
	Audit   audit.Writer
	Cache   cache.Cache
	Limiter ratelimit.Limiter
	Signer  Signer
	Mail    Mailer
	Config  Config

	Accounts    Accounts
	Profiles    ProfileFields
	Reports     Reports
	Flags       UserFlags
	Staff       Staff
	DemoMembers DemoMembers
}
