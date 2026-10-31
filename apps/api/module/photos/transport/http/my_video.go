package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/middleware"
	"api/module/photos/biz"
)

// MyVideoOutput is the body of myVideo.
type MyVideoOutput struct {
	Video *biz.ProfileVideo `json:"video"`
}

func (h *Handler) registerMyVideo(api huma.API) {
	uc := biz.NewMyVideo(h.Store, h.Deps)
	huma.Register(api, huma.Operation{
		OperationID: "myVideo", Method: http.MethodGet, Path: "/profile-video",
		Summary: "The signed-in member's video in any moderation status, or null (PRO-153)", Tags: []string{tag},
		Security: middleware.MemberSecurity, Middlewares: huma.Middlewares{h.Guards.MemberAuth(api)},
	}, func(ctx context.Context, _ *struct{}) (*httpx.Output[MyVideoOutput], error) {
		userID, err := httpx.MemberID(ctx)
		if err != nil {
			return nil, err
		}
		v, err := uc.Run(ctx, userID)
		return httpx.Wrap(MyVideoOutput{Video: v}, err)
	})
}
