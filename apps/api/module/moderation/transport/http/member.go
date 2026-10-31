package http

import (
	"context"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/internal/enum"
	"api/module/moderation/biz"
)

// NoticesOutput is the body of myModerationNotices (MOD-33).
type NoticesOutput struct {
	Notices []biz.Notice `json:"notices"`
}

type idPath struct {
	ID string `path:"id" format:"uuid"`
}

func (h *Handler) registerMember(api huma.API) {
	huma.Register(api, h.memberOp(api, "myModerationNotices", get, "/moderation/notices", "Warnings and cleared-content notices not yet acknowledged, oldest first (MOD-33)"),
		func(ctx context.Context, _ *struct{}) (*httpx.Output[NoticesOutput], error) {
			userID, err := httpx.MemberID(ctx)
			if err != nil {
				return nil, err
			}
			n, err := h.Svc.Notices(ctx, userID)
			if n == nil {
				n = []biz.Notice{}
			}
			return httpx.Wrap(NoticesOutput{Notices: n}, err)
		})

	huma.Register(api, h.memberOp(api, "acknowledgeModerationNotice", post, "/moderation/notices/{id}/acknowledge", "The member's OK on a notice (MOD-37)"),
		func(ctx context.Context, in *idPath) (*httpx.Output[ModerationOKOutput], error) {
			userID, err := httpx.MemberID(ctx)
			if err != nil {
				return nil, err
			}
			return httpx.Wrap(ModerationOKOutput{OK: true}, h.Svc.Acknowledge(ctx, userID, in.ID))
		})
}

// SubmitBanAppealInput is the appeal of a refused sign-in (MOD-82).
type SubmitBanAppealInput struct {
	Body struct {
		AppealToken string      `json:"appealToken" minLength:"1" maxLength:"200"`
		Message     string      `json:"message" doc:"20 to 2000 characters, trimmed"`
		Locale      enum.Locale `json:"locale,omitempty" enum:"en,vi"`
	}
}

// SubmittedAppealOutput is the body of submitBanAppeal.
type SubmittedAppealOutput struct {
	Appeal biz.SubmittedAppeal `json:"appeal"`
}

func (h *Handler) registerAppeals(api huma.API) {
	huma.Register(api, huma.Operation{
		OperationID: "submitBanAppeal", Method: post, Path: "/moderation/appeals", Tags: []string{tag},
		Summary: "Files an appeal against a ban or suspension with the token of the refused sign-in; no session (MOD-82). 5 per IP per hour",
	}, func(ctx context.Context, in *SubmitBanAppealInput) (*httpx.Output[SubmittedAppealOutput], error) {
		a, err := h.Svc.SubmitAppeal(ctx, in.Body.AppealToken, in.Body.Message, string(in.Body.Locale))
		return httpx.Wrap(SubmittedAppealOutput{Appeal: a}, err)
	})
}
