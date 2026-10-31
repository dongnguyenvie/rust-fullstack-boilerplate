package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/middleware"
	"api/module/chats/biz"
)

func (h *Handler) registerStartCall(api huma.API) {
	uc := biz.NewStartCall(h.Store, h.Deps)
	huma.Register(api, huma.Operation{
		OperationID: "startCall", Method: http.MethodPost, Path: "/conversations/{conversationId}/calls",
		Summary: "CHA-109: rings the other member; returns the caller's join", Tags: []string{tag},
		Security: middleware.MemberSecurity, Middlewares: huma.Middlewares{h.Guards.MemberAuth(api)},
	}, func(ctx context.Context, in *ConversationPath) (*httpx.Output[ChatCallOutputBody], error) {
		id, err := httpx.MemberID(ctx)
		if err != nil {
			return nil, err
		}
		c, err := uc.Run(ctx, id, in.ConversationID)
		return httpx.Wrap(ChatCallOutputBody{Call: chatCallOf(c)}, err)
	})
}
