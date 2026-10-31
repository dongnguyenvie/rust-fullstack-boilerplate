package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/middleware"
	"api/module/chats/biz"
)

// CreateConversationInput is the input of createConversation.
type CreateConversationInput struct {
	Body struct {
		MemberID string `json:"memberId" format:"uuid" doc:"The other member"`
	}
}

// CreateConversationOutput is the body of createConversation.
type CreateConversationOutput struct {
	Conversation ChatConversation `json:"conversation"`
}

func (h *Handler) registerCreateConversation(api huma.API) {
	uc := biz.NewCreateConversation(h.Store, h.Deps)
	huma.Register(api, huma.Operation{
		OperationID: "createConversation", Method: http.MethodPost, Path: "/conversations",
		Summary: "CHA-123..126: opens or returns the 1-1 conversation with a member; INVALID_TARGET for oneself, NOT_FOUND for an unknown or inactive member, CHAT_NOT_ALLOWED when the conversation gate refuses, RATE_LIMITED", Tags: []string{tag},
		Security: middleware.MemberSecurity, Middlewares: huma.Middlewares{h.Guards.MemberAuth(api)},
	}, func(ctx context.Context, in *CreateConversationInput) (*httpx.Output[CreateConversationOutput], error) {
		viewerID, err := httpx.MemberID(ctx)
		if err != nil {
			return nil, err
		}
		c, err := uc.Run(ctx, viewerID, in.Body.MemberID)
		return httpx.Wrap(CreateConversationOutput{Conversation: chatConversationOf(c)}, err)
	})
}
