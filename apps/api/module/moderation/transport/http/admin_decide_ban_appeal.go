package http

import (
	"context"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/internal/enum"
	"api/module/moderation/biz"
)

// DecideBanAppealInput upholds or overturns an appeal (MOD-85).
type DecideBanAppealInput struct {
	ID   string `path:"id" format:"uuid"`
	Body struct {
		Decision enum.AppealDecision `json:"decision" enum:"UPHOLD,OVERTURN"`
		Note     string              `json:"note" maxLength:"2000" doc:"At least 10 characters, internal"`
	}
}

// AppealOutput is the body of adminDecideBanAppeal.
type AppealOutput struct {
	Appeal AppealItem `json:"appeal"`
}

func (h *Handler) registerAdminDecideBanAppeal(api huma.API) {
	uc := biz.NewDecideAppeal(h.Store, h.Deps)
	huma.Register(api, h.adminOp(api, "adminDecideBanAppeal", post, "/admin/moderation/appeals/{id}/decide", "Upholds or overturns an appeal; an overturn also needs user:restore (MOD-85)", enum.PermissionKeyReportResolve),
		func(ctx context.Context, in *DecideBanAppealInput) (*httpx.Output[AppealOutput], error) {
			id, err := adminID(ctx)
			if err != nil {
				return nil, err
			}
			if in.Body.Decision == enum.AppealDecisionOverturn {
				if err := grants(ctx, enum.PermissionKeyUserRestore); err != nil {
					return nil, err
				}
			}
			a, err := uc.Run(ctx, id, in.ID, in.Body.Decision, in.Body.Note)
			return httpx.Wrap(AppealOutput{Appeal: appealItemOf(a)}, err)
		})
}
