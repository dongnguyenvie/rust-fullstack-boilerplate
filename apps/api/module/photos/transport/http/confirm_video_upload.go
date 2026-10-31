package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/middleware"
	"api/module/photos/biz"
)

// ConfirmVideoUploadInput is step 2 of the video upload.
type ConfirmVideoUploadInput struct {
	UploadID   string `json:"uploadId" format:"uuid"`
	DurationMs int    `json:"durationMs" minimum:"1"`
	Width      int    `json:"width" minimum:"1" maximum:"20000"`
	Height     int    `json:"height" minimum:"1" maximum:"20000"`
}

// VideoOutput is the body of confirmVideoUpload.
type VideoOutput struct {
	Video biz.ProfileVideo `json:"video"`
}

func (h *Handler) registerConfirmVideoUpload(api huma.API) {
	uc := biz.NewConfirmVideoUpload(h.Store, h.Deps)
	huma.Register(api, huma.Operation{
		OperationID: "confirmVideoUpload", Method: http.MethodPut, Path: "/profile-video",
		Summary: "Step 2: after the PUT, creates the video pending moderation and replaces the previous one. Idempotent", Tags: []string{tag},
		Security: middleware.MemberSecurity, Middlewares: huma.Middlewares{h.Guards.MemberAuth(api)},
	}, func(ctx context.Context, in *struct{ Body ConfirmVideoUploadInput }) (*httpx.Output[VideoOutput], error) {
		userID, err := httpx.MemberID(ctx)
		if err != nil {
			return nil, err
		}
		v, err := uc.Run(ctx, userID, biz.ConfirmVideoInput{
			UploadID: in.Body.UploadID, DurationMs: in.Body.DurationMs, Width: in.Body.Width, Height: in.Body.Height,
		})
		return httpx.Wrap(VideoOutput{Video: v}, err)
	})
}
