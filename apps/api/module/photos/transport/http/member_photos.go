package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/middleware"
	"api/module/photos/biz"
)

type memberPath struct {
	MemberID string `path:"memberId" format:"uuid"`
}

func (h *Handler) registerMemberPhotos(api huma.API) {
	uc := biz.NewMemberPhotos(h.Store, h.Deps)
	huma.Register(api, huma.Operation{
		OperationID: "memberPhotos", Method: http.MethodGet, Path: "/members/{memberId}/photos",
		Summary: "Another member's gallery in order; NOT_FOUND when hidden or blocked (PHO-9)", Tags: []string{tag},
		Security: middleware.MemberSecurity, Middlewares: huma.Middlewares{h.Guards.MemberAuth(api)},
	}, func(ctx context.Context, in *memberPath) (*httpx.Output[PhotosOutput], error) {
		userID, err := httpx.MemberID(ctx)
		if err != nil {
			return nil, err
		}
		photos, err := uc.Run(ctx, userID, in.MemberID)
		return httpx.Wrap(PhotosOutput{Data: photos}, err)
	})
}
