package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/module/discovery/biz"
)

func (h *Handler) registerActivateBoost(api huma.API) {
	uc := biz.NewActivateBoost(h.Store, h.Deps)
	huma.Register(api, h.memberOperation(api, "activateBoost", http.MethodPost, "/discovery/boost",
		"Start a 30-minute Boost from this month's allowance, then the purchased balance (DIS-101)"),
		func(ctx context.Context, _ *struct{}) (*httpx.Output[BoostBody], error) {
			id, err := httpx.MemberID(ctx)
			if err != nil {
				return nil, err
			}
			s, err := uc.Run(ctx, id)
			return httpx.Wrap(boostBodyOf(s), err)
		})
}
