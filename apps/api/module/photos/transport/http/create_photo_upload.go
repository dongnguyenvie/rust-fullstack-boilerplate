package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/middleware"
	"api/module/photos/biz"
)

// CreatePhotoUploadInput asks for an upload slot.
type CreatePhotoUploadInput struct {
	ContentType string `json:"contentType" enum:"image/jpeg,image/png,image/webp,image/heic"`
	SizeBytes   int    `json:"sizeBytes" minimum:"1" maximum:"10485760"`
}

func (h *Handler) registerCreatePhotoUpload(api huma.API) {
	uc := biz.NewCreatePhotoUpload(h.Store, h.Deps)
	huma.Register(api, huma.Operation{
		OperationID: "createPhotoUpload", Method: http.MethodPost, Path: "/photos/uploads",
		Summary: "Step 1: a presigned PUT URL for a new photo (PRO-20, PRO-21)", Tags: []string{tag},
		Security: middleware.MemberSecurity, Middlewares: huma.Middlewares{h.Guards.MemberAuth(api)},
	}, func(ctx context.Context, in *struct{ Body CreatePhotoUploadInput }) (*httpx.Output[CreateUploadOutput], error) {
		userID, err := httpx.MemberID(ctx)
		if err != nil {
			return nil, err
		}
		up, err := uc.Run(ctx, userID, in.Body.ContentType, in.Body.SizeBytes)
		return httpx.Wrap(CreateUploadOutput{Upload: mediaUploadOf(up)}, err)
	})
}
