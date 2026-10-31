package http

import (
	"time"

	"api/internal/enum"
	"api/module/swipes/biz"
)

// SwipeLimits is DIS-32, DIS-41, DIS-51: what the member has left.
type SwipeLimits struct {
	LikesRemaining      *int       `json:"likesRemaining" doc:"0-50 on the free plan; null = unlimited"`
	LikesResetAt        *time.Time `json:"likesResetAt" doc:"When the oldest like in the 12 h window frees up; null when none is used or unlimited"`
	SuperLikesRemaining *int       `json:"superLikesRemaining" doc:"Left for the member's local day; null = unlimited"`
	SuperLikesResetAt   time.Time  `json:"superLikesResetAt" doc:"Next local midnight in the member's time zone"`
	SuperLikesBalance   int        `json:"superLikesBalance" doc:"SUB-44: purchased Super Likes left; spent after the daily allowance"`
	CanRewind           bool       `json:"canRewind" doc:"Holds REWIND and the last swipe can be undone (DIS-50..53)"`
}

func swipeLimitsOf(v biz.LimitsView) SwipeLimits {
	return SwipeLimits{
		LikesRemaining: v.LikesRemaining, LikesResetAt: v.LikesResetAt, SuperLikesRemaining: v.SuperLikesRemaining,
		SuperLikesResetAt: v.SuperLikesResetAt, SuperLikesBalance: v.SuperLikesBalance, CanRewind: v.CanRewind,
	}
}

// SwipeModel is a stored swipe as the client sees it.
type SwipeModel struct {
	ID        string           `json:"id"`
	TargetID  string           `json:"targetId"`
	Action    enum.SwipeAction `json:"action" enum:"LIKE,PASS,SUPER_LIKE"`
	CreatedAt time.Time        `json:"createdAt"`
}

func swipeModelOf(v biz.SwipeView) SwipeModel {
	return SwipeModel{ID: v.ID, TargetID: v.TargetID, Action: v.Action, CreatedAt: v.CreatedAt}
}

// SwipeActivity is the "swipes" section of a member's detail page (the admin UserDetailSection).
type SwipeActivity struct {
	Swipes int `json:"swipes"`
	Likes  int `json:"likes" doc:"Likes and super likes sent"`
}
