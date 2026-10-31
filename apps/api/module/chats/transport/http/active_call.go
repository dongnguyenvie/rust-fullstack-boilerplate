package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/middleware"
	"api/module/chats/biz"
)

// ActiveChatCallOutputBody is the body of activeCall.
type ActiveChatCallOutputBody struct {
	Call *ChatCall `json:"call" doc:"Null when the member has no ringing or ongoing call"`
}

func (h *Handler) registerActiveCall(api huma.API) {
	uc := biz.NewActiveCall(h.Store, h.Deps)
	huma.Register(api, huma.Operation{
		OperationID: "activeCall", Method: http.MethodGet, Path: "/calls/active",
		Summary: "CHA-118: my ringing or ongoing call (app start, push tap, foreground)", Tags: []string{tag},
		Security: middleware.MemberSecurity, Middlewares: huma.Middlewares{h.Guards.MemberAuth(api)},
	}, func(ctx context.Context, _ *struct{}) (*httpx.Output[ActiveChatCallOutputBody], error) {
		id, err := httpx.MemberID(ctx)
		if err != nil {
			return nil, err
		}
		c, err := uc.Run(ctx, id)
		return httpx.Wrap(ActiveChatCallOutputBody{Call: chatCallPtrOf(c)}, err)
	})
}
