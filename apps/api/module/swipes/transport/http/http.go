// Package http is the REST surface of the swipes module: swipe, rewind, sent likes and limits.
package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/apperror"
	"api/common/paging"
	"api/common/reqctx"
	"api/internal/enum"
	"api/middleware"
	"api/module/swipes/biz"
)

const tag = "swipes"

// Handler holds the use cases the operations call.
type Handler struct {
	Swipes    *biz.Swipes
	Rewinds   *biz.Rewinds
	SentLikes *biz.SentLikes
	Limits    *biz.Limits
	Guards    *middleware.Guards
}

type output[T any] struct{ Body T }

func wrap[T any](v T, err error) (*output[T], error) {
	if err != nil {
		return nil, err
	}
	return &output[T]{Body: v}, nil
}

func member(ctx context.Context) (string, error) {
	m, ok := reqctx.MemberFrom(ctx)
	if !ok {
		return "", apperror.Unauthenticated("member sign-in required")
	}
	return m.UserID, nil
}

// SwipeInput is the body of swipe.
type SwipeInput struct {
	TargetID string           `json:"targetId" format:"uuid"`
	Action   enum.SwipeAction `json:"action" enum:"LIKE,PASS,SUPER_LIKE"`
}

type swipeInput struct {
	Body SwipeInput
}

type sentLikesInput struct {
	First int    `query:"first" minimum:"1" maximum:"50" default:"20" doc:"Page size"`
	After string `query:"after" doc:"endCursor of the previous page"`
}

// SwipeLimitsBody is the body of swipeLimits.
type SwipeLimitsBody struct {
	Limits biz.SwipeLimits `json:"limits"`
}

// Register adds the operations to api (the /v1 group).
func (h *Handler) Register(api huma.API) {
	auth := huma.Middlewares{h.Guards.MemberAuth(api)}
	op := func(id, method, path, summary string) huma.Operation {
		return huma.Operation{
			OperationID: id, Method: method, Path: path, Summary: summary, Tags: []string{tag},
			Security: middleware.MemberSecurity, Middlewares: auth,
		}
	}

	huma.Register(api, op("swipe", http.MethodPost, "/swipes",
		"Like, pass or super like a card (DIS-25..43); the same action again replays, another is ALREADY_SWIPED"),
		func(ctx context.Context, in *swipeInput) (*output[biz.SwipeResult], error) {
			id, err := member(ctx)
			if err != nil {
				return nil, err
			}
			return wrap(h.Swipes.Swipe(ctx, id, in.Body.TargetID, in.Body.Action))
		})

	huma.Register(api, op("rewind", http.MethodPost, "/swipes/rewind",
		"Undo the last swipe (DIS-50..55): REWIND only, one level, never a swipe that made a match"),
		func(ctx context.Context, _ *struct{}) (*output[biz.RewindResult], error) {
			id, err := member(ctx)
			if err != nil {
				return nil, err
			}
			return wrap(h.Rewinds.Rewind(ctx, id))
		})

	huma.Register(api, op("sentLikes", http.MethodGet, "/swipes/sent-likes",
		"Likes sent in the last 7 days without a match yet (SUB-40, SENT_LIKES)"),
		func(ctx context.Context, in *sentLikesInput) (*output[paging.Page[biz.SentLike]], error) {
			id, err := member(ctx)
			if err != nil {
				return nil, err
			}
			return wrap(h.SentLikes.List(ctx, id, in.First, in.After))
		})

	huma.Register(api, op("swipeLimits", http.MethodGet, "/swipes/limits",
		"Likes and super likes left, reset times and whether rewind is available (DIS-32, DIS-41)"),
		func(ctx context.Context, _ *struct{}) (*output[SwipeLimitsBody], error) {
			id, err := member(ctx)
			if err != nil {
				return nil, err
			}
			l, err := h.Limits.Get(ctx, id)
			return wrap(SwipeLimitsBody{Limits: l}, err)
		})

	// gen:operations
}
