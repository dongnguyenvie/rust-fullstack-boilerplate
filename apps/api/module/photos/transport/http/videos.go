package http

import (
	"context"

	"github.com/danielgtaylor/huma/v2"

	"api/module/photos/biz"
)

// MyVideoOutput is the body of myVideo.
type MyVideoOutput struct {
	Video *biz.ProfileVideo `json:"video"`
}

// CreateVideoUploadInput asks for the video upload slot.
type CreateVideoUploadInput struct {
	ContentType string `json:"contentType" enum:"video/mp4,video/quicktime,video/webm"`
	SizeBytes   int    `json:"sizeBytes" minimum:"1" maximum:"31457280"`
	DurationMs  int    `json:"durationMs" minimum:"1" doc:"Client-measured length; above 15000 is VIDEO_INVALID (PRO-151)"`
}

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

func (h *Handler) registerVideo(api huma.API) {
	huma.Register(api, h.op(api, "myVideo", get, "/profile-video", "The signed-in member's video in any moderation status, or null (PRO-153)"),
		func(ctx context.Context, _ *struct{}) (*output[MyVideoOutput], error) {
			userID, err := member(ctx)
			if err != nil {
				return nil, err
			}
			v, err := h.Svc.MyVideo(ctx, userID)
			return wrap(MyVideoOutput{Video: v}, err)
		})

	huma.Register(api, h.op(api, "createVideoUpload", post, "/profile-video/uploads", "Step 1: a presigned PUT URL for the video (PRO-150, PRO-151)"),
		func(ctx context.Context, in *struct{ Body CreateVideoUploadInput }) (*output[CreateUploadOutput], error) {
			userID, err := member(ctx)
			if err != nil {
				return nil, err
			}
			up, err := h.Svc.CreateVideoUpload(ctx, userID, in.Body.ContentType, in.Body.SizeBytes, in.Body.DurationMs)
			return wrap(CreateUploadOutput{Upload: up}, err)
		})

	huma.Register(api, h.op(api, "confirmVideoUpload", put, "/profile-video", "Step 2: after the PUT, creates the video pending moderation and replaces the previous one. Idempotent"),
		func(ctx context.Context, in *struct{ Body ConfirmVideoUploadInput }) (*output[VideoOutput], error) {
			userID, err := member(ctx)
			if err != nil {
				return nil, err
			}
			v, err := h.Svc.ConfirmVideoUpload(ctx, userID, biz.ConfirmVideoInput{
				UploadID: in.Body.UploadID, DurationMs: in.Body.DurationMs, Width: in.Body.Width, Height: in.Body.Height,
			})
			return wrap(VideoOutput{Video: v}, err)
		})

	huma.Register(api, h.op(api, "deleteVideo", del, "/profile-video", "Removes the member's video"),
		func(ctx context.Context, _ *struct{}) (*output[DeleteMediaOutput], error) {
			userID, err := member(ctx)
			if err != nil {
				return nil, err
			}
			return wrap(DeleteMediaOutput{OK: true}, h.Svc.DeleteVideo(ctx, userID))
		})
}
