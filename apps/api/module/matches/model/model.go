// Package model holds the matches module's entity, errors, events and constants.
package model

import (
	"net/http"
	"time"

	"api/common/apperror"
)

// Match is a mutual like (MAT-1..3), table matches. The pair is stored in id order (MAT-2).
type Match struct {
	ID            string     `gorm:"column:id;primaryKey"`
	UserLowID     string     `gorm:"column:user_low_id"`
	UserHighID    string     `gorm:"column:user_high_id"`
	CreatedAt     time.Time  `gorm:"column:created_at"`
	IsSuperLike   bool       `gorm:"column:is_super_like"`
	UnmatchedAt   *time.Time `gorm:"column:unmatched_at"`
	UnmatchedByID *string    `gorm:"column:unmatched_by_id"`
	EndedReason   *string    `gorm:"column:ended_reason"`
	SeenByLowAt   *time.Time `gorm:"column:seen_by_low_at"`
	SeenByHighAt  *time.Time `gorm:"column:seen_by_high_at"`
	ExpiresAt     *time.Time `gorm:"column:expires_at"`
	ExtendedAt    *time.Time `gorm:"column:extended_at"`
	ExtendedByID  *string    `gorm:"column:extended_by_id"`
	UpdatedAt     time.Time  `gorm:"column:updated_at"`
}

// TableName is the table of Match.
func (Match) TableName() string { return "matches" }

// Other is the member of the pair who is not viewerID.
func (m Match) Other(viewerID string) string {
	if m.UserLowID == viewerID {
		return m.UserHighID
	}
	return m.UserLowID
}

// IsNewFor is MAT-12: the viewer's own seen timestamp is still empty.
func (m Match) IsNewFor(viewerID string) bool {
	if m.UserLowID == viewerID {
		return m.SeenByLowAt == nil
	}
	return m.SeenByHighAt == nil
}

// CanExtend is MAT-64: one extend per match, before it is due.
func (m Match) CanExtend(now time.Time) bool {
	return m.UnmatchedAt == nil && m.ExtendedAt == nil && m.ExpiresAt != nil && m.ExpiresAt.After(now)
}

// OrderedPair is the pair in storage order (MAT-2).
func OrderedPair(a, b string) (low, high string) {
	if a < b {
		return a, b
	}
	return b, a
}

// Errors of the matches module (packages/core MatchErrorCode).
var (
	ErrNotFound            = apperror.New(http.StatusNotFound, apperror.CodeNotFound, "")
	ErrEntitlementRequired = apperror.New(http.StatusForbidden, apperror.CodeEntitlementRequired, "")
	ErrExtendNotAllowed    = apperror.New(http.StatusConflict, apperror.CodeExtendNotAllowed, "")
)

// EndedReason is why a match ended (stored in ended_reason).
type EndedReason string

// EndedReason values.
const (
	EndedUnmatch EndedReason = "unmatch"
	EndedBlock   EndedReason = "block"
	EndedDeleted EndedReason = "deleted"
	EndedBanned  EndedReason = "banned"
	// EndedExpired is MAT-62: nobody wrote before expires_at.
	EndedExpired EndedReason = "expired"
)

// Page sizes and limits (matches.constants.ts, MATCH_WINDOW).
const (
	MatchesPageSize      = 30
	MatchesPageMax       = 50
	UnseenMatchesMax     = 50
	LikesYouPageSize     = 20
	LikesYouPageMax      = 50
	LikesYouPreviewCount = 10
	// LikersCap bounds one likes-you read; the count shown stops at 99+ anyway.
	LikersCap = 1000

	MatchWindow = 48 * time.Hour
	ExtendBy    = 24 * time.Hour
	// SweepBatch is MAT-62: the backstop sweep ends at most this many due matches per run.
	SweepBatch = 500
)

// Jobs of the `matches` lane (MAT-62).
const (
	JobExpire      = "matches.expire"
	JobExpirySweep = "matches.expiry-sweep"
	// CronExpirySweep is the hourly backstop for lost expiry jobs.
	CronExpirySweep = "0 * * * *"
)

// ExpireJob is the payload of matches.expire: the id carries the time so an extend gets a new job.
type ExpireJob struct {
	MatchID string `json:"matchId"`
	// ExpiresAt is the expiry in Unix milliseconds the job was scheduled for.
	ExpiresAt int64 `json:"expiresAt"`
}

// Domain events (ENG-91), published in the transaction of the change. Notifications, chats and
// analytics listen.
const (
	TopicCreated   = "matches.created"
	TopicUnmatched = "matches.unmatched"
	TopicExtended  = "matches.extended"
)

// Lane is the queue lane of this module's jobs and listeners (ENG-476).
const Lane = "matches"

// UserGoneEvent is the payload of users.deleted and users.purged this module reads.
type UserGoneEvent struct {
	UserID string `json:"userId"`
}

// MessageSentEvent is the part of chats.messageSent this module reads.
type MessageSentEvent struct {
	MatchID string `json:"matchId"`
}

// Realtime event types (match.created and match.removed).
const (
	RealtimeCreated = "match.created"
	RealtimeRemoved = "match.removed"
)

// CreatedEvent is matches.created: once per match.
type CreatedEvent struct {
	MatchID    string `json:"matchId"`
	UserLowID  string `json:"userLowId"`
	UserHighID string `json:"userHighId"`
	// SecondSwiperID got the match in the swipe response.
	SecondSwiperID string `json:"secondSwiperId"`
	// FirstSwiperID liked first; they get the push and the realtime event.
	FirstSwiperID string     `json:"firstSwiperId"`
	IsSuperLike   bool       `json:"isSuperLike"`
	CreatedAt     time.Time  `json:"createdAt"`
	ExpiresAt     *time.Time `json:"expiresAt"`
}

// ExtendedEvent is matches.extended (MAT-64).
type ExtendedEvent struct {
	MatchID    string    `json:"matchId"`
	UserLowID  string    `json:"userLowId"`
	UserHighID string    `json:"userHighId"`
	ExtendedBy string    `json:"extendedBy"`
	ExpiresAt  time.Time `json:"expiresAt"`
}

// UnmatchedEvent is matches.unmatched: once per match.
type UnmatchedEvent struct {
	MatchID    string `json:"matchId"`
	UserLowID  string `json:"userLowId"`
	UserHighID string `json:"userHighId"`
	// EndedBy is nil for deletion, ban and expiry.
	EndedBy *string     `json:"endedBy"`
	Reason  EndedReason `json:"reason"`
}
