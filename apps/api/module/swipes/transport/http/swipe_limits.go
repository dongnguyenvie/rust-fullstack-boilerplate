package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/middleware"
	"api/module/swipes/biz"
)

// SwipeLimitsBody is the body of swipeLimits.
type SwipeLimitsBody struct {
	Limits SwipeLimits `json:"limits"`
}

func (h *Handler) registerSwipeLimits(api huma.API) {
	uc := biz.NewSwipeLimits(h.Store, h.Deps)
	huma.Register(api, huma.Operation{
		OperationID: "swipeLimits", Method: http.MethodGet, Path: "/swipes/limits",
		Summary: "Likes and super likes left, reset times and whether rewind is available (DIS-32, DIS-41)",
		Tags:    []string{tag}, Security: middleware.MemberSecurity, Middlewares: huma.Middlewares{h.Guards.MemberAuth(api)},
	}, func(ctx context.Context, _ *struct{}) (*httpx.Output[SwipeLimitsBody], error) {
		id, err := httpx.MemberID(ctx)
		if err != nil {
			return nil, err
		}
		v, err := uc.Run(ctx, id)
		return httpx.Wrap(SwipeLimitsBody{Limits: swipeLimitsOf(v)}, err)
	})
}
