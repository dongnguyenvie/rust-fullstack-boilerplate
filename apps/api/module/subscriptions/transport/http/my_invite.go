package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
)

func (h *Handler) registerMyInvite(api huma.API) {
	uc := h.referrals()
	huma.Register(api, h.member(api, "myInvite", http.MethodGet, "/subscriptions/invite",
		"The member's invite code, link and reward progress (SUB-31)"),
		func(ctx context.Context, _ *struct{}) (*httpx.Output[SubscriptionInviteBody], error) {
			id, err := httpx.MemberID(ctx)
			if err != nil {
				return nil, err
			}
			inv, err := uc.MyInvite(ctx, id)
			return httpx.Wrap(inviteBodyOf(inv), err)
		})
}
