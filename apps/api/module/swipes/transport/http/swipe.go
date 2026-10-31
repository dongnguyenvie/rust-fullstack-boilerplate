package http

import (
	"context"
	"net/http"
	"time"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/internal/enum"
	"api/middleware"
	profilesport "api/module/profiles/port"
	"api/module/swipes/biz"
)

// SwipeInput is the body of swipe.
type SwipeInput struct {
	TargetID string           `json:"targetId" format:"uuid"`
	Action   enum.SwipeAction `json:"action" enum:"LIKE,PASS,SUPER_LIKE"`
}

type swipeInput struct {
	Body SwipeInput
}

// SwipeMatch is the "It's a match" payload of a swipe that completed a pair (MAT-10).
type SwipeMatch struct {
	MatchID     string                      `json:"matchId"`
	ID          string                      `json:"id" doc:"Same as matchId"`
	CreatedAt   time.Time                   `json:"createdAt"`
	IsSuperLike bool                        `json:"isSuperLike"`
	ExpiresAt   *time.Time                  `json:"expiresAt" doc:"MAT-60: null once a message was sent or for an ended match"`
	CanExtend   bool                        `json:"canExtend" doc:"MAT-64: extendMatch would succeed now"`
	Other       *profilesport.PublicProfile `json:"other" doc:"The other member; null when hidden from the viewer"`
}

// SwipeResult is the body of swipe.
type SwipeResult struct {
	Swipe  SwipeModel  `json:"swipe"`
	Match  *SwipeMatch `json:"match" doc:"Null for a pass, or when the other member has not liked back"`
	Limits SwipeLimits `json:"limits"`
}

func swipeResultOf(v biz.SwipeResult) SwipeResult {
	out := SwipeResult{Swipe: swipeModelOf(v.Swipe), Limits: swipeLimitsOf(v.Limits)}
	if m := v.Match; m != nil {
		out.Match = &SwipeMatch{
			MatchID: m.MatchID, ID: m.MatchID, CreatedAt: m.CreatedAt, IsSuperLike: m.IsSuperLike,
			ExpiresAt: m.ExpiresAt, CanExtend: m.CanExtend, Other: m.Other,
		}
	}
	return out
}

func (h *Handler) registerSwipe(api huma.API) {
	uc := biz.NewSwipe(h.Store, h.Deps)
	huma.Register(api, huma.Operation{
		OperationID: "swipe", Method: http.MethodPost, Path: "/swipes",
		Summary: "Like, pass or super like a card (DIS-25..43); the same action again replays, another is ALREADY_SWIPED",
		Tags:    []string{tag}, Security: middleware.MemberSecurity, Middlewares: huma.Middlewares{h.Guards.MemberAuth(api)},
	}, func(ctx context.Context, in *swipeInput) (*httpx.Output[SwipeResult], error) {
		id, err := httpx.MemberID(ctx)
		if err != nil {
			return nil, err
		}
		v, err := uc.Run(ctx, id, in.Body.TargetID, in.Body.Action)
		return httpx.Wrap(swipeResultOf(v), err)
	})
}
