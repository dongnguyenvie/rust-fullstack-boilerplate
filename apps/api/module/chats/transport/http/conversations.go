package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/common/paging"
	"api/middleware"
	"api/module/chats/biz"
)

// ConversationsInput is the input of conversations.
type ConversationsInput struct {
	First int    `query:"first" minimum:"1" maximum:"100" doc:"Page size, 30 by default"`
	After string `query:"after" doc:"endCursor of the previous page"`
}

func (h *Handler) registerConversations(api huma.API) {
	uc := biz.NewConversations(h.Store, h.Deps)
	huma.Register(api, huma.Operation{
		OperationID: "conversations", Method: http.MethodGet, Path: "/conversations",
		Summary: "CHA-21..23: open conversations with a message, latest first", Tags: []string{tag},
		Security: middleware.MemberSecurity, Middlewares: huma.Middlewares{h.Guards.MemberAuth(api)},
	}, func(ctx context.Context, in *ConversationsInput) (*httpx.Output[paging.Page[ChatConversation]], error) {
		id, err := httpx.MemberID(ctx)
		if err != nil {
			return nil, err
		}
		page, err := uc.Run(ctx, id, in.First, in.After)
		data := make([]ChatConversation, len(page.Data))
		for i, c := range page.Data {
			data[i] = chatConversationOf(c)
		}
		return httpx.Wrap(paging.Page[ChatConversation]{Data: data, PageInfo: page.PageInfo}, err)
	})
}
