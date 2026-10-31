package http

import (
	"context"
	"net/http"
	"time"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/middleware"
	"api/module/safety/biz"
)

// ReportableContact is a row of reportableContacts (SAF-13).
type ReportableContact struct {
	UserID    string    `json:"userId"`
	MatchID   string    `json:"matchId"`
	FirstName string    `json:"firstName"`
	Photo     *string   `json:"photo"`
	MatchedAt time.Time `json:"matchedAt"`
	EndedAt   time.Time `json:"endedAt"`
}

// ReportableContactsOutput is the body of reportableContacts.
type ReportableContactsOutput struct {
	Contacts []ReportableContact `json:"contacts"`
}

func reportableContactsOf(in []biz.ReportableContact) ReportableContactsOutput {
	out := make([]ReportableContact, len(in))
	for i, c := range in {
		out[i] = ReportableContact{UserID: c.UserID, MatchID: c.MatchID, FirstName: c.FirstName, Photo: c.Photo, MatchedAt: c.MatchedAt, EndedAt: c.EndedAt}
	}
	return ReportableContactsOutput{Contacts: out}
}

func (h *Handler) registerReportableContacts(api huma.API) {
	uc := biz.NewReportableContacts(biz.NewBlockReads(h.Store), h.Deps)
	huma.Register(api, huma.Operation{
		OperationID: "reportableContacts", Method: http.MethodGet, Path: "/safety/reportable-contacts",
		Summary: "People matched with in the last 180 days, for Past matches (SAF-13)", Tags: []string{tag},
		Security: middleware.MemberSecurity, Middlewares: huma.Middlewares{h.Guards.MemberAuth(api)},
	}, func(ctx context.Context, _ *struct{}) (*httpx.Output[ReportableContactsOutput], error) {
		id, err := httpx.MemberID(ctx)
		if err != nil {
			return nil, err
		}
		contacts, err := uc.Run(ctx, id)
		return httpx.Wrap(reportableContactsOf(contacts), err)
	})
}
