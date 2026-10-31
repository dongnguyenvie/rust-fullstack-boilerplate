package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/module/discovery/biz"
)

// DismissBoostSummaryInput is the body of dismissBoostSummary.
type DismissBoostSummaryInput struct {
	ID string `json:"id" format:"uuid" doc:"The ended Boost whose summary was shown (boost.summary.id)"`
}

type dismissInput struct {
	Body DismissBoostSummaryInput
}

func (h *Handler) registerDismissBoostSummary(api huma.API) {
	uc := biz.NewDismissBoostSummary(h.Store, h.Deps)
	huma.Register(api, h.memberOperation(api, "dismissBoostSummary", http.MethodPost, "/discovery/boost/dismiss-summary",
		"The member has seen an ended Boost's summary (DIS-105)"),
		func(ctx context.Context, in *dismissInput) (*httpx.Output[BoostBody], error) {
			id, err := httpx.MemberID(ctx)
			if err != nil {
				return nil, err
			}
			s, err := uc.Run(ctx, id, in.Body.ID)
			return httpx.Wrap(boostBodyOf(s), err)
		})
}
