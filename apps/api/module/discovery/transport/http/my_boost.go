package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/module/discovery/biz"
)

func (h *Handler) registerMyBoost(api huma.API) {
	uc := biz.NewMyBoost(h.Store, h.Deps)
	huma.Register(api, h.memberOperation(api, "myBoost", http.MethodGet, "/discovery/boost",
		"Boosts left this month, the running Boost and the summary still to show (DIS-105)"),
		func(ctx context.Context, _ *struct{}) (*httpx.Output[BoostBody], error) {
			id, err := httpx.MemberID(ctx)
			if err != nil {
				return nil, err
			}
			s, err := uc.Run(ctx, id)
			return httpx.Wrap(boostBodyOf(s), err)
		})
}
