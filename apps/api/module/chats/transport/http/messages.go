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

// MessagesInput is the input of messages.
type MessagesInput struct {
	ConversationPath
	First  int    `query:"first" minimum:"1" maximum:"100" doc:"Page size, 50 by default"`
	Before string `query:"before" format:"uuid" doc:"Message id: the page of messages older than it"`
	After  string `query:"after" format:"uuid" doc:"Message id: the page of messages newer than it (reconnect catch-up)"`
}

func (h *Handler) registerMessages(api huma.API) {
	uc := biz.NewMessages(h.Store, h.Deps)
	huma.Register(api, huma.Operation{
		OperationID: "messages", Method: http.MethodGet, Path: "/conversations/{conversationId}/messages",
		Summary: "CHA-23, CHA-15: messages newest first; before for history, after to catch up", Tags: []string{tag},
		Security: middleware.MemberSecurity, Middlewares: huma.Middlewares{h.Guards.MemberAuth(api)},
	}, func(ctx context.Context, in *MessagesInput) (*httpx.Output[paging.Page[ChatMessage]], error) {
		id, err := httpx.MemberID(ctx)
		if err != nil {
			return nil, err
		}
		page, err := uc.Run(ctx, id, in.ConversationID, in.First, in.Before, in.After)
		data := make([]ChatMessage, len(page.Data))
		for i, m := range page.Data {
			data[i] = chatMessageOf(m)
		}
		return httpx.Wrap(paging.Page[ChatMessage]{Data: data, PageInfo: page.PageInfo}, err)
	})
}
