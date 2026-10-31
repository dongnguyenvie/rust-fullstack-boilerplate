package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/middleware"
	"api/module/chats/biz"
)

// SetTypingInput is the input of setTyping.
type SetTypingInput struct {
	ConversationPath
	Body struct {
		IsTyping bool `json:"isTyping"`
	}
}

func (h *Handler) registerSetTyping(api huma.API) {
	uc := biz.NewSetTyping(h.Store, h.Deps)
	huma.Register(api, huma.Operation{
		OperationID: "setTyping", Method: http.MethodPost, Path: "/conversations/{conversationId}/typing",
		Summary: "CHA-19: ephemeral, expires after 5 s without a refresh", Tags: []string{tag},
		Security: middleware.MemberSecurity, Middlewares: huma.Middlewares{h.Guards.MemberAuth(api)},
	}, func(ctx context.Context, in *SetTypingInput) (*httpx.Output[ChatOkOutputBody], error) {
		id, err := httpx.MemberID(ctx)
		if err != nil {
			return nil, err
		}
		return httpx.Wrap(ChatOkOutputBody{Ok: true}, uc.Run(ctx, id, in.ConversationID, in.Body.IsTyping))
	})
}
