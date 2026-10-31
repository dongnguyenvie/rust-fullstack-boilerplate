package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/middleware"
	"api/module/chats/biz"
)

// UnsendMessageInput is the input of unsendMessage.
type UnsendMessageInput struct {
	MessageID string `path:"messageId" format:"uuid"`
}

func (h *Handler) registerUnsendMessage(api huma.API) {
	uc := biz.NewUnsendMessage(h.Store, h.Deps)
	huma.Register(api, huma.Operation{
		OperationID: "unsendMessage", Method: http.MethodPost, Path: "/messages/{messageId}/unsend",
		Summary: "CHA-90..92: own message, within 15 minutes; UNSEND_EXPIRED after", Tags: []string{tag},
		Security: middleware.MemberSecurity, Middlewares: huma.Middlewares{h.Guards.MemberAuth(api)},
	}, func(ctx context.Context, in *UnsendMessageInput) (*httpx.Output[ChatMessageOutputBody], error) {
		id, err := httpx.MemberID(ctx)
		if err != nil {
			return nil, err
		}
		m, err := uc.Run(ctx, id, in.MessageID)
		return httpx.Wrap(ChatMessageOutputBody{Message: chatMessageOf(m)}, err)
	})
}
