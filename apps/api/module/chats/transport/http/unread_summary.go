package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/middleware"
	"api/module/chats/biz"
)

// ChatUnreadSummary is the tab badges (CHA-20).
type ChatUnreadSummary struct {
	Conversations int `json:"conversations" doc:"Open conversations with at least one unread message"`
	Messages      int `json:"messages" doc:"Unread messages across open conversations (the client shows 99+)"`
}

func (h *Handler) registerUnreadSummary(api huma.API) {
	uc := biz.NewUnreadSummary(h.Store, h.Deps)
	huma.Register(api, huma.Operation{
		OperationID: "unreadSummary", Method: http.MethodGet, Path: "/conversations/unread-summary",
		Summary: "CHA-20: tab badges", Tags: []string{tag},
		Security: middleware.MemberSecurity, Middlewares: huma.Middlewares{h.Guards.MemberAuth(api)},
	}, func(ctx context.Context, _ *struct{}) (*httpx.Output[ChatUnreadSummary], error) {
		id, err := httpx.MemberID(ctx)
		if err != nil {
			return nil, err
		}
		sum, err := uc.Run(ctx, id)
		return httpx.Wrap(ChatUnreadSummary{Conversations: sum.Conversations, Messages: sum.Messages}, err)
	})
}
