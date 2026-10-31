package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/middleware"
	"api/module/chats/biz"
)

// SetConversationViewingInput is the input of setConversationViewing.
type SetConversationViewingInput struct {
	ConversationPath
	Body struct {
		Viewing bool `json:"viewing" doc:"true every 30 s while the conversation is open, false on leaving"`
	}
}

func (h *Handler) registerSetConversationViewing(api huma.API) {
	uc := biz.NewSetConversationViewing(h.Store, h.Deps)
	huma.Register(api, huma.Operation{
		OperationID: "setConversationViewing", Method: http.MethodPut, Path: "/conversations/{conversationId}/viewing",
		Summary: "NTF-2: the conversation is open on a device (refresh every 30 s); notifications skip its pushes", Tags: []string{tag},
		Security: middleware.MemberSecurity, Middlewares: huma.Middlewares{h.Guards.MemberAuth(api)},
	}, func(ctx context.Context, in *SetConversationViewingInput) (*httpx.Output[ChatOkOutputBody], error) {
		id, err := httpx.MemberID(ctx)
		if err != nil {
			return nil, err
		}
		return httpx.Wrap(ChatOkOutputBody{Ok: true}, uc.Run(ctx, id, in.ConversationID, in.Body.Viewing))
	})
}
