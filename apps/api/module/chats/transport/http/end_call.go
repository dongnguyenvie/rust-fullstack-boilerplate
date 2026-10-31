package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/middleware"
	"api/module/chats/biz"
)

func (h *Handler) registerEndCall(api huma.API) {
	uc := biz.NewEndCall(h.Store, h.Deps)
	huma.Register(api, huma.Operation{
		OperationID: "endCall", Method: http.MethodPost, Path: "/calls/{callId}/end",
		Summary: "CHA-112: cancel, decline or hang up, depending on who and when", Tags: []string{tag},
		Security: middleware.MemberSecurity, Middlewares: huma.Middlewares{h.Guards.MemberAuth(api)},
	}, func(ctx context.Context, in *CallPath) (*httpx.Output[ChatCallOutputBody], error) {
		id, err := httpx.MemberID(ctx)
		if err != nil {
			return nil, err
		}
		c, err := uc.Run(ctx, id, in.CallID)
		return httpx.Wrap(ChatCallOutputBody{Call: chatCallOf(c)}, err)
	})
}
