package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/middleware"
	"api/module/chats/biz"
)

func (h *Handler) registerCreateChatPhotoUpload(api huma.API) {
	uc := biz.NewCreateChatPhotoUpload(h.Store, h.Deps)
	huma.Register(api, huma.Operation{
		OperationID: "createChatPhotoUpload", Method: http.MethodPost, Path: "/chat-uploads/photos",
		Summary: "CHA-7 step 1: presigned PUT for a private chat photo", Tags: []string{tag},
		Security: middleware.MemberSecurity, Middlewares: huma.Middlewares{h.Guards.MemberAuth(api)},
	}, func(ctx context.Context, in *CreateChatUploadInput) (*httpx.Output[ChatUploadSlot], error) {
		id, err := httpx.MemberID(ctx)
		if err != nil {
			return nil, err
		}
		slot, err := uc.Run(ctx, id, in.Body.ContentType, in.Body.SizeBytes)
		return httpx.Wrap(chatUploadSlotOf(slot), err)
	})
}
