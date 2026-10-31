package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/middleware"
	"api/module/swipes/biz"
)

// RewindResult is the body of rewind.
type RewindResult struct {
	Swipe  SwipeModel  `json:"swipe" doc:"The swipe that was undone; the client puts that card back on top (DIS-50)"`
	Limits SwipeLimits `json:"limits"`
}

func (h *Handler) registerRewind(api huma.API) {
	uc := biz.NewRewind(h.Store, h.Deps)
	huma.Register(api, huma.Operation{
		OperationID: "rewind", Method: http.MethodPost, Path: "/swipes/rewind",
		Summary: "Undo the last swipe (DIS-50..55): REWIND only, one level, never a swipe that made a match",
		Tags:    []string{tag}, Security: middleware.MemberSecurity, Middlewares: huma.Middlewares{h.Guards.MemberAuth(api)},
	}, func(ctx context.Context, _ *struct{}) (*httpx.Output[RewindResult], error) {
		id, err := httpx.MemberID(ctx)
		if err != nil {
			return nil, err
		}
		v, err := uc.Run(ctx, id)
		return httpx.Wrap(RewindResult{Swipe: swipeModelOf(v.Swipe), Limits: swipeLimitsOf(v.Limits)}, err)
	})
}
