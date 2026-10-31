package model

import "time"

// Domain events (ENG-91), published in the transaction of the change. Notifications, chats and
// analytics listen.
const (
	TopicCreated   = "matches.created"
	TopicUnmatched = "matches.unmatched"
	TopicExtended  = "matches.extended"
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

// UserGoneEvent is the payload of users.deleted and users.purged this module reads.
type UserGoneEvent struct {
	UserID string `json:"userId"`
}

// MessageSentEvent is the part of chats.messageSent this module reads.
type MessageSentEvent struct {
	MatchID string `json:"matchId"`
}

// Realtime event types (match.created and match.removed, ENG-38).
const (
	RealtimeCreated = "match.created"
	RealtimeRemoved = "match.removed"
)
