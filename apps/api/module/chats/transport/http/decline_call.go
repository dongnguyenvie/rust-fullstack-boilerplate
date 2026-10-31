package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/middleware"
	"api/module/chats/biz"
)

func (h *Handler) registerDeclineCall(api huma.API) {
	uc := biz.NewDeclineCall(h.Store, h.Deps)
	huma.Register(api, huma.Operation{
		OperationID: "declineCall", Method: http.MethodPost, Path: "/calls/{callId}/decline",
		Summary: "CHA-111: decline a ringing call", Tags: []string{tag},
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
