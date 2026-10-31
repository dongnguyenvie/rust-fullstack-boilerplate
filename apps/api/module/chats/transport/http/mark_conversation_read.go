package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/middleware"
	"api/module/chats/biz"
)

// MarkConversationReadInput is the input of markConversationRead.
type MarkConversationReadInput struct {
	ConversationPath
	Body struct {
		MessageID string `json:"messageId" format:"uuid" doc:"The newest message the member has seen"`
	}
}

// MarkConversationReadOutputBody is the body of markConversationRead.
type MarkConversationReadOutputBody struct {
	Receipt ChatReadReceipt `json:"receipt"`
}

func (h *Handler) registerMarkConversationRead(api huma.API) {
	uc := biz.NewMarkConversationRead(h.Store, h.Deps)
	huma.Register(api, huma.Operation{
		OperationID: "markConversationRead", Method: http.MethodPost, Path: "/conversations/{conversationId}/read",
		Summary: "CHA-17: moves the read position forward only", Tags: []string{tag},
		Security: middleware.MemberSecurity, Middlewares: huma.Middlewares{h.Guards.MemberAuth(api)},
	}, func(ctx context.Context, in *MarkConversationReadInput) (*httpx.Output[MarkConversationReadOutputBody], error) {
		id, err := httpx.MemberID(ctx)
		if err != nil {
			return nil, err
		}
		r, err := uc.Run(ctx, id, in.ConversationID, in.Body.MessageID)
		return httpx.Wrap(MarkConversationReadOutputBody{Receipt: chatReadReceiptOf(r)}, err)
	})
}
