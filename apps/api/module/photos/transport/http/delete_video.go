package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/middleware"
	"api/module/photos/biz"
)

func (h *Handler) registerDeleteVideo(api huma.API) {
	uc := biz.NewDeleteVideo(h.Store, h.Deps)
	huma.Register(api, huma.Operation{
		OperationID: "deleteVideo", Method: http.MethodDelete, Path: "/profile-video",
		Summary: "Removes the member's video", Tags: []string{tag},
		Security: middleware.MemberSecurity, Middlewares: huma.Middlewares{h.Guards.MemberAuth(api)},
	}, func(ctx context.Context, _ *struct{}) (*httpx.Output[DeleteMediaOutput], error) {
		userID, err := httpx.MemberID(ctx)
		if err != nil {
			return nil, err
		}
		return httpx.Wrap(DeleteMediaOutput{OK: true}, uc.Run(ctx, userID))
	})
}
