package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/middleware"
	"api/module/chats/biz"
)

// OpenConversationInput is the input of openConversation.
type OpenConversationInput struct {
	Body OpenConversationRequest
}

// OpenConversationRequest is the request body of openConversation.
type OpenConversationRequest struct {
	UserID string `json:"userId" format:"uuid" doc:"The other member"`
}

func (h *Handler) registerOpenConversation(api huma.API) {
	uc := biz.NewOpenConversation(h.Store, h.Deps)
	huma.Register(api, huma.Operation{
		OperationID: "openConversation", Method: http.MethodPost, Path: "/conversations",
		Summary: "P4.1: opens or returns the 1-1 conversation with another member; CHAT_NOT_ALLOWED when the conversation gate refuses, NOT_FOUND for oneself or a member out of reach (P3.4)", Tags: []string{tag},
		Security: middleware.MemberSecurity, Middlewares: huma.Middlewares{h.Guards.MemberAuth(api)},
	}, func(ctx context.Context, in *OpenConversationInput) (*httpx.Output[ChatConversationOutputBody], error) {
		viewerID, err := httpx.MemberID(ctx)
		if err != nil {
			return nil, err
		}
		c, err := uc.Run(ctx, viewerID, in.Body.UserID)
		return httpx.Wrap(ChatConversationOutputBody{Conversation: chatConversationOf(c)}, err)
	})
}
