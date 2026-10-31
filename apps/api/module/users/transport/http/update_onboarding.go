package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/internal/enum"
	"api/module/users/biz"
)

// UpdateOnboardingInput is partial: each step saves its own field (PRO-2). The birthday goes
// through confirmBirthday.
type UpdateOnboardingInput struct {
	FirstName    *string       `json:"firstName,omitempty" maxLength:"100"`
	Gender       *enum.Gender  `json:"gender,omitempty" enum:"WOMAN,MAN,NONBINARY"`
	InterestedIn []enum.Gender `json:"interestedIn,omitempty" minItems:"1" maxItems:"3" uniqueItems:"true" enum:"WOMAN,MAN,NONBINARY"`
}

func (h *Handler) registerUpdateOnboarding(api huma.API) {
	uc := biz.NewUpdateOnboarding(h.Store, h.Deps)
	huma.Register(api, h.operation(api, "updateOnboarding", http.MethodPatch, "/me", "Save onboarding steps (name, gender, interested in)", true),
		func(ctx context.Context, in *struct{ Body UpdateOnboardingInput }) (*httpx.Output[MeOutputBody], error) {
			id, err := httpx.MemberID(ctx)
			if err != nil {
				return nil, err
			}
			b := in.Body
			m, err := uc.Run(ctx, id, biz.OnboardingInput{FirstName: b.FirstName, Gender: b.Gender, InterestedIn: b.InterestedIn})
			return httpx.Wrap(meBodyOf(m), err)
		})
}
