package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/middleware"
	"api/module/photos/biz"
)

type photoPath struct {
	ID string `path:"id" format:"uuid"`
}

func (h *Handler) registerDeletePhoto(api huma.API) {
	uc := biz.NewDeletePhoto(h.Store, h.Deps)
	huma.Register(api, huma.Operation{
		OperationID: "deletePhoto", Method: http.MethodDelete, Path: "/photos/{id}",
		Summary: "Deletes a photo; after onboarding at least 2 usable photos stay (PRO-23)", Tags: []string{tag},
		Security: middleware.MemberSecurity, Middlewares: huma.Middlewares{h.Guards.MemberAuth(api)},
	}, func(ctx context.Context, in *photoPath) (*httpx.Output[DeleteMediaOutput], error) {
		userID, err := httpx.MemberID(ctx)
		if err != nil {
			return nil, err
		}
		return httpx.Wrap(DeleteMediaOutput{OK: true}, uc.Run(ctx, userID, in.ID))
	})
}
