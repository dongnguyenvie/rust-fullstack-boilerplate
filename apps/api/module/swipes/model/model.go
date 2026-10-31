// Package model holds the swipes module's entities, errors, events and constants.
package model

import (
	"net/http"
	"time"

	"api/common/apperror"
	"api/internal/enum"
)

// Swipe is one swipe (DIS-25), table swipes.
type Swipe struct {
	ID              string    `gorm:"column:id;primaryKey"`
	SwiperID        string    `gorm:"column:swiper_id"`
	TargetID        string    `gorm:"column:target_id"`
	Action          string    `gorm:"column:action"`
	IsPriority      bool      `gorm:"column:is_priority"`
	SuperLikeSource *string   `gorm:"column:super_like_source"`
	CreatedAt       time.Time `gorm:"column:created_at"`
}

// TableName is the table of Swipe.
func (Swipe) TableName() string { return "swipes" }

// SwipeRewind is one undone swipe (DIS-50), table swipe_rewinds.
type SwipeRewind struct {
	ID        string    `gorm:"column:id;primaryKey"`
	SwipeID   string    `gorm:"column:swipe_id"`
	SwiperID  string    `gorm:"column:swiper_id"`
	TargetID  string    `gorm:"column:target_id"`
	Action    string    `gorm:"column:action"`
	SwipedAt  time.Time `gorm:"column:swiped_at"`
	UndoneAt  time.Time `gorm:"column:undone_at"`
	CreatedAt time.Time `gorm:"column:created_at"`
}

// TableName is the table of SwipeRewind.
func (SwipeRewind) TableName() string { return "swipe_rewinds" }

// Errors of the swipes module (packages/core SwipeErrorCode).
var (
	ErrOnboardingRequired    = apperror.New(http.StatusForbidden, apperror.CodeOnboardingRequired, "")
	ErrLocationRequired      = apperror.New(http.StatusBadRequest, apperror.CodeLocationRequired, "")
	ErrProfilePaused         = apperror.New(http.StatusForbidden, apperror.CodeProfilePaused, "")
	ErrNotFound              = apperror.New(http.StatusNotFound, apperror.CodeNotFound, "")
	ErrAlreadySwiped         = apperror.New(http.StatusConflict, apperror.CodeAlreadySwiped, "")
	ErrLikeLimitReached      = apperror.New(http.StatusTooManyRequests, apperror.CodeLikeLimitReached, "")
	ErrSuperLikeLimitReached = apperror.New(http.StatusTooManyRequests, apperror.CodeSuperLikeLimitReached, "")
	ErrRateLimited           = apperror.New(http.StatusTooManyRequests, apperror.CodeRateLimited, "")
	ErrEntitlementRequired   = apperror.New(http.StatusForbidden, apperror.CodeEntitlementRequired, "")
	ErrRewindNotAllowed      = apperror.New(http.StatusConflict, apperror.CodeRewindNotAllowed, "")
)

// DIS-30..33 (SWIPE_LIMITS) and SUB-40.
const (
	LikeWindow         = 12 * time.Hour
	SendsWindow        = 24 * time.Hour
	AntiBotSendsPerDay = 1000
	SentLikesDays      = 7
	SentLikesPageSize  = 20
	SentLikesPageMax   = 50
	// SentLikesCap bounds one sent-likes read.
	SentLikesCap = 500
)

// Domain events (ENG-91), published in the swipe's transaction. Passes are never published (DIS-29).
const (
	TopicLiked      = "swipes.liked"
	TopicSuperLiked = "swipes.superLiked"
	// TopicRewound is DIS-50: a like or super like was undone (DIS-54: a push already sent stays).
	TopicRewound = "swipes.rewound"
)

// Lane is the queue lane of this module's listeners (ENG-476).
const Lane = "swipes"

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
