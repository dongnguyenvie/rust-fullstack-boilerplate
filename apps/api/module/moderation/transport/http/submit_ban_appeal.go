package http

import (
	"context"
	"time"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/internal/enum"
	"api/module/moderation/biz"
)

// SubmitBanAppealInput is the appeal of a refused sign-in (MOD-82).
type SubmitBanAppealInput struct {
	Body struct {
		AppealToken string      `json:"appealToken" minLength:"1" maxLength:"200"`
		Message     string      `json:"message" doc:"20 to 2000 characters, trimmed"`
		Locale      enum.Locale `json:"locale,omitempty" enum:"en,vi"`
	}
}

// SubmittedAppeal is the member's receipt (MOD-82).
type SubmittedAppeal struct {
	ID           string                    `json:"id"`
	Status       enum.AppealStatus         `json:"status" enum:"PENDING,UPHELD,OVERTURNED"`
	SanctionType enum.ModerationActionType `json:"sanctionType" enum:"BAN,SUSPEND"`
	CreatedAt    time.Time                 `json:"createdAt"`
}

// SubmittedAppealOutput is the body of submitBanAppeal.
type SubmittedAppealOutput struct {
	Appeal SubmittedAppeal `json:"appeal"`
}

func (h *Handler) registerSubmitBanAppeal(api huma.API) {
	uc := biz.NewSubmitAppeal(h.Store, h.Deps)
	huma.Register(api, huma.Operation{
		OperationID: "submitBanAppeal", Method: post, Path: "/moderation/appeals", Tags: []string{tag},
		Summary: "Files an appeal against a ban or suspension with the token of the refused sign-in; no session (MOD-82). 5 per IP per hour",
	}, func(ctx context.Context, in *SubmitBanAppealInput) (*httpx.Output[SubmittedAppealOutput], error) {
		a, err := uc.Run(ctx, in.Body.AppealToken, in.Body.Message, string(in.Body.Locale))
		return httpx.Wrap(SubmittedAppealOutput{Appeal: SubmittedAppeal{ID: a.ID, Status: a.Status, SanctionType: a.SanctionType, CreatedAt: a.CreatedAt}}, err)
	})
}
