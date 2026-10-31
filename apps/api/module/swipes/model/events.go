package model

import (
	"time"

	"api/internal/enum"
)

// Domain events (ENG-91), published in the swipe's transaction. Passes are never published (DIS-29).
const (
	TopicLiked      = "swipes.liked"
	TopicSuperLiked = "swipes.superLiked"
	// TopicRewound is DIS-50: a like or super like was undone (DIS-54: a push already sent stays).
	TopicRewound = "swipes.rewound"
)

// UserPurgedEvent is the part of users.purged this module reads.
type UserPurgedEvent struct {
	UserID string `json:"userId"`
}

// SwipeEvent is the payload of the swipe topics.
type SwipeEvent struct {
	SwipeID  string           `json:"swipeId"`
	SwiperID string           `json:"swiperId"`
	TargetID string           `json:"targetId"`
	Action   enum.SwipeAction `json:"action"`
	// MatchID is set when this swipe completed a match (MAT-1).
	MatchID   *string   `json:"matchId"`
	CreatedAt time.Time `json:"createdAt"`
}
