package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/middleware"
	"api/module/chats/biz"
)

func (h *Handler) registerAnswerCall(api huma.API) {
	uc := biz.NewAnswerCall(h.Store, h.Deps)
	huma.Register(api, huma.Operation{
		OperationID: "answerCall", Method: http.MethodPost, Path: "/calls/{callId}/answer",
		Summary: "CHA-111: the callee's join while ringing; unchanged otherwise", Tags: []string{tag},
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
