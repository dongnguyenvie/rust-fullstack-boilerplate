package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/middleware"
	"api/module/photos/biz"
)

// MyPhotosOutput is the body of myPhotos and reorderPhotos.
type MyPhotosOutput struct {
	Photos []biz.Photo `json:"photos"`
}

func (h *Handler) registerMyPhotos(api huma.API) {
	uc := biz.NewMyPhotos(h.Store, h.Deps)
	huma.Register(api, huma.Operation{
		OperationID: "myPhotos", Method: http.MethodGet, Path: "/photos",
		Summary: "The signed-in member's photos, every moderation status, in order", Tags: []string{tag},
		Security: middleware.MemberSecurity, Middlewares: huma.Middlewares{h.Guards.MemberAuth(api)},
	}, func(ctx context.Context, _ *struct{}) (*httpx.Output[MyPhotosOutput], error) {
		userID, err := httpx.MemberID(ctx)
		if err != nil {
			return nil, err
		}
		photos, err := uc.Run(ctx, userID)
		return httpx.Wrap(MyPhotosOutput{Photos: photos}, err)
	})
}
