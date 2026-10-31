package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/middleware"
	"api/module/chats/biz"
)

func (h *Handler) registerKeepCallAlive(api huma.API) {
	uc := biz.NewKeepCallAlive(h.Store, h.Deps)
	huma.Register(api, huma.Operation{
		OperationID: "keepCallAlive", Method: http.MethodPost, Path: "/calls/{callId}/keep-alive",
		Summary: "CHA-113: every 20 s while ongoing; ok is false once the call is final", Tags: []string{tag},
		Security: middleware.MemberSecurity, Middlewares: huma.Middlewares{h.Guards.MemberAuth(api)},
	}, func(ctx context.Context, in *CallPath) (*httpx.Output[ChatOkOutputBody], error) {
		id, err := httpx.MemberID(ctx)
		if err != nil {
			return nil, err
		}
		alive, err := uc.Run(ctx, id, in.CallID)
		return httpx.Wrap(ChatOkOutputBody{Ok: alive}, err)
	})
}
