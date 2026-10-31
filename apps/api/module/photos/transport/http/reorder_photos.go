package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/middleware"
	"api/module/photos/biz"
)

// ReorderPhotosInput is the member's complete photo set in the new order (PRO-22).
type ReorderPhotosInput struct {
	PhotoIDs []string `json:"photoIds" maxItems:"9" uniqueItems:"true"`
}

func (h *Handler) registerReorderPhotos(api huma.API) {
	uc := biz.NewReorderPhotos(h.Store, h.Deps)
	huma.Register(api, huma.Operation{
		OperationID: "reorderPhotos", Method: http.MethodPut, Path: "/photos/order",
		Summary: "Takes the complete ordered list of the member's photo ids (PRO-22)", Tags: []string{tag},
		Security: middleware.MemberSecurity, Middlewares: huma.Middlewares{h.Guards.MemberAuth(api)},
	}, func(ctx context.Context, in *struct{ Body ReorderPhotosInput }) (*httpx.Output[MyPhotosOutput], error) {
		userID, err := httpx.MemberID(ctx)
		if err != nil {
			return nil, err
		}
		photos, err := uc.Run(ctx, userID, in.Body.PhotoIDs)
		return httpx.Wrap(MyPhotosOutput{Photos: photos}, err)
	})
}
