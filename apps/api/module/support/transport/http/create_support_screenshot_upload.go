package http

import (
	"context"
	"net/http"
	"time"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/middleware"
	"api/module/support/biz"
)

// CreateSupportScreenshotUploadInputBody is the request of createSupportScreenshotUpload.
type CreateSupportScreenshotUploadInputBody struct {
	Filename    string `json:"filename" minLength:"1" maxLength:"255"`
	ContentType string `json:"contentType" enum:"image/jpeg,image/png,image/webp,image/heic"`
	FileSize    int    `json:"fileSize" minimum:"1" maximum:"5242880" doc:"Bytes, at most 5 MB"`
}

// UploadStruct is the upload of createSupportScreenshotUpload; the name keeps the schema the
// contract already published (D9.1).
type UploadStruct struct {
	File      SupportFile `json:"file"`
	UploadURL string      `json:"uploadUrl"`
	ExpiresIn int         `json:"expiresIn"`
	ExpiresAt time.Time   `json:"expiresAt"`
}

// CreateSupportScreenshotUploadOutputBody is the response of createSupportScreenshotUpload.
type CreateSupportScreenshotUploadOutputBody struct {
	Upload UploadStruct `json:"upload"`
}

type createSupportScreenshotUploadInput struct {
	Body CreateSupportScreenshotUploadInputBody
}

func (h *Handler) registerCreateSupportScreenshotUpload(api huma.API) {
	uc := biz.NewCreateScreenshotUpload(h.Deps)
	huma.Register(api, huma.Operation{
		OperationID: "createSupportScreenshotUpload", Method: http.MethodPost, Path: "/support-requests/screenshots",
		Summary: "Presign a private screenshot upload", Tags: []string{tag}, Security: middleware.MemberSecurity,
		Middlewares: huma.Middlewares{h.Guards.MemberAuth(api)}, DefaultStatus: http.StatusCreated,
	}, func(ctx context.Context, in *createSupportScreenshotUploadInput) (*httpx.Output[CreateSupportScreenshotUploadOutputBody], error) {
		userID, err := httpx.MemberID(ctx)
		if err != nil {
			return nil, err
		}
		b := in.Body
		up, err := uc.Run(ctx, userID, biz.ScreenshotUploadInput{
			Filename: b.Filename, ContentType: b.ContentType, FileSize: b.FileSize,
		})
		if err != nil {
			return nil, err
		}
		var body CreateSupportScreenshotUploadOutputBody
		body.Upload.File = SupportFile{ID: up.File.ID, FeatureType: up.File.FeatureType, Status: up.File.Status}
		body.Upload.UploadURL, body.Upload.ExpiresIn, body.Upload.ExpiresAt = up.UploadURL, up.ExpiresIn, up.ExpiresAt
		return httpx.Wrap(body, nil)
	})
}
