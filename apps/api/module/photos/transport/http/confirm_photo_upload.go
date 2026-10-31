package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/middleware"
	"api/module/photos/biz"
)

// ConfirmPhotoUploadInput is step 2 of a photo upload.
type ConfirmPhotoUploadInput struct {
	UploadID string `json:"uploadId" format:"uuid"`
	Width    int    `json:"width" minimum:"1" maximum:"20000"`
	Height   int    `json:"height" minimum:"1" maximum:"20000"`
	Position *int   `json:"position,omitempty" minimum:"0" maximum:"8" doc:"Intended 0-based slot; later photos shift down. Omitted or too large means last, so parallel uploads keep their order"`
}

// PhotoOutput is the body of confirmPhotoUpload.
type PhotoOutput struct {
	Photo biz.Photo `json:"photo"`
}

func (h *Handler) registerConfirmPhotoUpload(api huma.API) {
	uc := biz.NewConfirmPhotoUpload(h.Store, h.Deps)
	huma.Register(api, huma.Operation{
		OperationID: "confirmPhotoUpload", Method: http.MethodPost, Path: "/photos",
		Summary: "Step 2: after the PUT, creates the photo at its slot, pending moderation. Idempotent", Tags: []string{tag},
		Security: middleware.MemberSecurity, Middlewares: huma.Middlewares{h.Guards.MemberAuth(api)},
	}, func(ctx context.Context, in *struct{ Body ConfirmPhotoUploadInput }) (*httpx.Output[PhotoOutput], error) {
		userID, err := httpx.MemberID(ctx)
		if err != nil {
			return nil, err
		}
		p, err := uc.Run(ctx, userID, biz.ConfirmPhotoInput{
			UploadID: in.Body.UploadID, Width: in.Body.Width, Height: in.Body.Height, Position: in.Body.Position,
		})
		return httpx.Wrap(PhotoOutput{Photo: p}, err)
	})
}
