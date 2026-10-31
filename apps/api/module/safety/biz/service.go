// Package biz holds the safety use cases: block, report with evidence, auto-hide, flags and
// contact blocking (safety.md).
package biz

import (
	"context"
	"encoding/json"
	"log/slog"
	"time"

	"api/common/clock"
	"api/component/pubsub"
	"api/component/ratelimit"
	"api/internal/enum"
	"api/module/safety/model"
)

// Store is the safety storage. InTx runs fn in one transaction (common/dbtx): every Store call, and
// every call to another module, made with the ctx fn receives joins it.
type Store interface {
	InTx(ctx context.Context, fn func(ctx context.Context) error) error

	// CreateBlock inserts the pair; false when it already existed.
	CreateBlock(ctx context.Context, b *model.Block) (bool, error)
	BlockedAmong(ctx context.Context, viewerID string, ids []string) ([]string, error)
	BlockedIDs(ctx context.Context, userID string) ([]string, error)
	IsBlockedEitherWay(ctx context.Context, a, b string) (bool, error)
	DeleteBlocksOf(ctx context.Context, userID string) error

	OpenReport(ctx context.Context, reporterID, reportedID string, since time.Time) (*model.Report, error)
	CreateReport(ctx context.Context, r *model.Report) error
	UpdateReport(ctx context.Context, r *model.Report) error
	CreateSnapshot(ctx context.Context, s *model.ReportSnapshot) error
	// DismissedAsNotAViolation counts the reporter's reports dismissed as NOT_A_VIOLATION since.
	DismissedAsNotAViolation(ctx context.Context, reporterID string, since time.Time) (int, error)
	// TrustedOpenReporters counts distinct reporters of open, trusted, not-dismissed reports since.
	TrustedOpenReporters(ctx context.Context, reportedID string, since time.Time) (int, error)
	RaiseOpenReportsToUrgent(ctx context.Context, reportedID string, at time.Time) error

	OpenFlag(ctx context.Context, userID string, typ enum.UserFlagType) (*model.UserFlag, error)
	CreateFlag(ctx context.Context, f *model.UserFlag) error
	SetFlagPriority(ctx context.Context, flagID string, p enum.ModerationPriority, at time.Time) error
	ResolveFlag(ctx context.Context, userID string, typ enum.UserFlagType, resolution string, at time.Time) (bool, error)
	// RecentClearedFlag reports a LIKE_EVERYONE flag still open or CLEARed after since.
	RecentClearedFlag(ctx context.Context, userID string, typ enum.UserFlagType, since time.Time) (bool, error)
	HasOpenFlag(ctx context.Context, userID string, typ enum.UserFlagType) (bool, error)
	AutoHiddenIDs(ctx context.Context) ([]string, error)

	CreateConfirmation(ctx context.Context, c *model.OffensiveSendConfirmation) error
	CountConfirmations(ctx context.Context, userID string, since time.Time) (int, error)
	DeleteConfirmationsBefore(ctx context.Context, before time.Time) error
	DeleteConfirmationsOf(ctx context.Context, userID string) error

	ContactSummary(ctx context.Context, ownerID string) (count int, syncedAt *time.Time, err error)
	ReplaceContactBlocks(ctx context.Context, ownerID string, rows []model.ContactBlock) error
	DeleteContactBlocks(ctx context.Context, ownerID string) error
	// ExcludedByContacts are the members the viewer blocked by contact, and the owners who did so
	// to the viewer (SAF-51).
	ExcludedByContacts(ctx context.Context, viewerID string) ([]string, error)
	// IndexWatermark is the latest change stamp indexed with the pepper version, zero when none.
	IndexWatermark(ctx context.Context, version string) (time.Time, error)
	IndexState(ctx context.Context, userID string) (*model.ContactIndexState, error)
	ReplaceIdentityHashes(ctx context.Context, userID string, rows []model.ContactIdentityHash, state model.ContactIndexState) error
	DeleteContactIndex(ctx context.Context, userID string) error
}

// ProfileText is the text of a profile as evidence (SAF-34).
type ProfileText struct {
	FirstName *string `json:"firstName"`
	Bio       *string `json:"bio"`
	JobTitle  *string `json:"jobTitle"`
	Company   *string `json:"company"`
	School    *string `json:"school"`
}

// SourcePhoto is a live photo of a member, any moderation status.
type SourcePhoto struct {
	ID               string
	Position         int
	ModerationStatus string
	Key              string
	Bucket           string
}

// Card is the public card of a member for a viewer (SAF-13).
type Card struct {
	UserID    string
	FirstName string
	// Photo is the read URL of the main photo, nil without one.
	Photo *string
}

// Identities are the phone and email identities of a member (SAF-51): phones in E.164, emails
// as held (the index lowercases and drops tombstone .invalid addresses).
type Identities struct {
	Phones []string
	Emails []string
}

// IdentityStamp is a member whose identities changed at ChangedAt.
type IdentityStamp struct {
	UserID    string
	ChangedAt time.Time
}

// Members is what safety asks of the users and profiles modules.
type Members interface {
	// Exists reports a member account that is not purged.
	Exists(ctx context.Context, userID string) (bool, error)
	// Status is the member status; ok false when there is no such member.
	Status(ctx context.Context, userID string) (status enum.MemberStatus, ok bool, err error)
	// TransitionStatus moves the status from one value to another; false when it was not `from`.
	TransitionStatus(ctx context.Context, userID string, from, to enum.MemberStatus) (bool, error)
	// Snapshot is the profile text and every live photo, nil when the member has no profile.
	Snapshot(ctx context.Context, userID string) (*ProfileText, []SourcePhoto, error)
	// Cards are the cards of the members the viewer may see (suspended, banned, deleted and
	// blocked members are absent), by user id.
	Cards(ctx context.Context, viewerID string, userIDs []string) (map[string]Card, error)
	Identities(ctx context.Context, userID string) (Identities, error)
	// IdentityChanges lists members whose identities were created or changed after since, oldest
	// change first.
	IdentityChanges(ctx context.Context, since time.Time, limit int) ([]IdentityStamp, error)
}

// EndedMatch is a match that ended (SAF-13).
type EndedMatch struct {
	MatchID   string
	OtherID   string
	MatchedAt time.Time
	EndedAt   time.Time
}

// Matches is what safety asks of the matches module.
type Matches interface {
	// EndBetween ends the pair's live match with the reason (the generic matches:removed event
	// and the conversation closing follow); a no-op without one.
	EndBetween(ctx context.Context, a, b, reason, actorID string) error
	// EndedSince lists the viewer's matches that ended after since, newest end first.
	EndedSince(ctx context.Context, userID string, since time.Time, limit int) ([]EndedMatch, error)
}

// ChatMessage is a message kept as evidence (SAF-34).
type ChatMessage struct {
	ID              string
	SenderID        string
	Kind            string
	Text            *string
	CreatedAt       time.Time
	PhotoStatus     *string
	PhotoKey        *string
	PhotoBucket     *string
	GifURL          *string
	VoiceKey        *string
	VoiceBucket     *string
	VoiceDurationMs *int
	UnsentAt        *time.Time
}

// Conversations is what safety asks of the chats module.
type Conversations interface {
	// Shared reports a conversation both members belong to.
	Shared(ctx context.Context, conversationID, a, b string) (bool, error)
	// OfPair is the conversation of the pair's match, "" when there is none.
	OfPair(ctx context.Context, a, b string) (string, error)
	// Last is the last limit messages of the conversation, oldest first, deleted and unsent
	// ones included; exists false when the conversation itself is gone.
	Last(ctx context.Context, conversationID string, limit int) (msgs []ChatMessage, exists bool, err error)
}

// Objects copies objects inside the bucket (evidence/<uuid>/...).
type Objects interface {
	Copy(ctx context.Context, srcKey, dstKey string) error
}

// LikeStats are a member's recent swipes (SAF-26).
type LikeStats struct{ Total, Likes int }

// Swipes is what safety asks of the swipes module.
type Swipes interface {
	// LikeStats counts the member's most recent window swipes and the likes + super likes in them.
	LikeStats(ctx context.Context, userID string, window int) (LikeStats, error)
	// SwipersSince lists members who swiped after since.
	SwipersSince(ctx context.Context, since time.Time) ([]string, error)
}

// Deps are the collaborators of Service.
type Deps struct {
	Store         Store
	Members       Members
	Matches       Matches
	Conversations Conversations
	Objects       Objects
	Swipes        Swipes
	PubSub        pubsub.PubSub
	Limiter       ratelimit.Limiter
	Clock         clock.Clock
	Log           *slog.Logger
	// Pepper peppers contact-block hashes (CONTACT_BLOCK_PEPPER, SAF-49).
	Pepper string
}

// Service holds every safety use case.
type Service struct{ Deps }

// New returns the service.
func New(d Deps) *Service { return &Service{Deps: d} }

// publish sends a domain event after commit; a failure is logged, never returned.
func (s *Service) publish(ctx context.Context, topic string, payload any) {
	data, err := json.Marshal(payload)
	if err == nil {
		err = s.PubSub.Publish(ctx, topic, data)
	}
	if err != nil {
		s.Log.WarnContext(ctx, "safety: event not published", "topic", topic, "err", err)
	}
}
