package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/middleware"
	"api/module/chats/biz"
)

// ChatConversationOutputBody is the body of conversation.
type ChatConversationOutputBody struct {
	Conversation ChatConversation `json:"conversation"`
}

func (h *Handler) registerConversation(api huma.API) {
	uc := biz.NewConversation(h.Store, h.Deps)
	huma.Register(api, huma.Operation{
		OperationID: "conversation", Method: http.MethodGet, Path: "/conversations/{conversationId}",
		Summary: "One open conversation; NOT_FOUND when closed, foreign or blocked (CHA-29)", Tags: []string{tag},
		Security: middleware.MemberSecurity, Middlewares: huma.Middlewares{h.Guards.MemberAuth(api)},
	}, func(ctx context.Context, in *ConversationPath) (*httpx.Output[ChatConversationOutputBody], error) {
		id, err := httpx.MemberID(ctx)
		if err != nil {
			return nil, err
		}
		c, err := uc.Run(ctx, id, in.ConversationID)
		return httpx.Wrap(ChatConversationOutputBody{Conversation: chatConversationOf(c)}, err)
	})
}
