package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/module/users/biz"
)

func (h *Handler) registerCompleteOnboarding(api huma.API) {
	uc := biz.NewCompleteOnboarding(h.Store, h.Deps)
	huma.Register(api, h.operation(api, "completeOnboarding", http.MethodPost, "/me/onboarding/complete", "Finish onboarding", true),
		func(ctx context.Context, _ *struct{}) (*httpx.Output[MeOutputBody], error) {
			id, err := httpx.MemberID(ctx)
			if err != nil {
				return nil, err
			}
			m, err := uc.Run(ctx, id)
			return httpx.Wrap(meBodyOf(m), err)
		})
}
