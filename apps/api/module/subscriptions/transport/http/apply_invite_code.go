package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
)

func (h *Handler) registerApplyInviteCode(api huma.API) {
	uc := h.referrals()
	huma.Register(api, h.member(api, "applyInviteCode", http.MethodPost, "/subscriptions/invite/apply",
		"Enter the code of the member who invited this one (SUB-32, SUB-35)"),
		func(ctx context.Context, in *bodyInput[SubscriptionCodeInput]) (*httpx.Output[SubscriptionInviteBody], error) {
			id, err := httpx.MemberID(ctx)
			if err != nil {
				return nil, err
			}
			inv, err := uc.ApplyCode(ctx, id, in.Body.Code)
			return httpx.Wrap(inviteBodyOf(inv), err)
		})
}
