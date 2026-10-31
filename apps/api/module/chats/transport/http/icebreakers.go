package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/middleware"
	"api/module/chats/biz"
)

// IcebreakersInput is the input of icebreakers.
type IcebreakersInput struct {
	ConversationPath
	Locale string `query:"locale" enum:"en,vi" doc:"The viewer's locale by default"`
}

// ChatIcebreaker is a suggested opener for an empty conversation (CHA-50).
type ChatIcebreaker struct {
	Key  string `json:"key" doc:"Template key, e.g. interest.coffee, detail.job, generic.week"`
	Text string `json:"text"`
}

// IcebreakersOutputBody is the body of icebreakers.
type IcebreakersOutputBody struct {
	Icebreakers []ChatIcebreaker `json:"icebreakers"`
}

func (h *Handler) registerIcebreakers(api huma.API) {
	uc := biz.NewIcebreakers(h.Store, h.Deps)
	huma.Register(api, huma.Operation{
		OperationID: "icebreakers", Method: http.MethodGet, Path: "/conversations/{conversationId}/icebreakers",
		Summary: "CHA-50..54: 3 suggested openers, none once the conversation has a message", Tags: []string{tag},
		Security: middleware.MemberSecurity, Middlewares: huma.Middlewares{h.Guards.MemberAuth(api)},
	}, func(ctx context.Context, in *IcebreakersInput) (*httpx.Output[IcebreakersOutputBody], error) {
		id, err := httpx.MemberID(ctx)
		if err != nil {
			return nil, err
		}
		list, err := uc.Run(ctx, id, in.ConversationID, in.Locale)
		out := make([]ChatIcebreaker, len(list))
		for i, b := range list {
			out[i] = ChatIcebreaker{Key: b.Key, Text: b.Text}
		}
		return httpx.Wrap(IcebreakersOutputBody{Icebreakers: out}, err)
	})
}
