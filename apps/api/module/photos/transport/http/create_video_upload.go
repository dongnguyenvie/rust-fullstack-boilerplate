package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/middleware"
	"api/module/photos/biz"
)

// CreateVideoUploadInput asks for the video upload slot.
type CreateVideoUploadInput struct {
	ContentType string `json:"contentType" enum:"video/mp4,video/quicktime,video/webm"`
	SizeBytes   int    `json:"sizeBytes" minimum:"1" maximum:"31457280"`
	DurationMs  int    `json:"durationMs" minimum:"1" doc:"Client-measured length; above 15000 is VIDEO_INVALID (PRO-151)"`
}

func (h *Handler) registerCreateVideoUpload(api huma.API) {
	uc := biz.NewCreateVideoUpload(h.Deps)
	huma.Register(api, huma.Operation{
		OperationID: "createVideoUpload", Method: http.MethodPost, Path: "/profile-video/uploads",
		Summary: "Step 1: a presigned PUT URL for the video (PRO-150, PRO-151)", Tags: []string{tag},
		Security: middleware.MemberSecurity, Middlewares: huma.Middlewares{h.Guards.MemberAuth(api)},
	}, func(ctx context.Context, in *struct{ Body CreateVideoUploadInput }) (*httpx.Output[CreateUploadOutput], error) {
		userID, err := httpx.MemberID(ctx)
		if err != nil {
			return nil, err
		}
		up, err := uc.Run(ctx, userID, in.Body.ContentType, in.Body.SizeBytes, in.Body.DurationMs)
		return httpx.Wrap(CreateUploadOutput{Upload: mediaUploadOf(up)}, err)
	})
}
