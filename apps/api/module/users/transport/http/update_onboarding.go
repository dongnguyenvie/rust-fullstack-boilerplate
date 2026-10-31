package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/module/users/biz"
)

// UpdateOnboardingInput saves the first name (ACC-181).
type UpdateOnboardingInput struct {
	FirstName *string `json:"firstName,omitempty" maxLength:"100"`
}

func (h *Handler) registerUpdateOnboarding(api huma.API) {
	uc := biz.NewUpdateOnboarding(h.Store, h.Deps)
	huma.Register(api, h.operation(api, "updateOnboarding", http.MethodPatch, "/me", "Save the first name", true),
		func(ctx context.Context, in *struct{ Body UpdateOnboardingInput }) (*httpx.Output[MeOutputBody], error) {
			id, err := httpx.MemberID(ctx)
			if err != nil {
				return nil, err
			}
			b := in.Body
			m, err := uc.Run(ctx, id, biz.OnboardingInput{FirstName: b.FirstName})
			return httpx.Wrap(meBodyOf(m), err)
		})
}
