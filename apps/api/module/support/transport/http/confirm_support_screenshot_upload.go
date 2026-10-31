package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/middleware"
	"api/module/support/biz"
)

// ConfirmSupportScreenshotUploadOutputBody is the response of confirmSupportScreenshotUpload.
type ConfirmSupportScreenshotUploadOutputBody struct {
	File SupportFile `json:"file"`
}

func (h *Handler) registerConfirmSupportScreenshotUpload(api huma.API) {
	uc := biz.NewConfirmScreenshotUpload(h.Deps)
	huma.Register(api, huma.Operation{
		OperationID: "confirmSupportScreenshotUpload", Method: http.MethodPost, Path: "/support-requests/screenshots/{id}/confirm",
		Summary: "Confirm the screenshot upload", Tags: []string{tag}, Security: middleware.MemberSecurity,
		Middlewares: huma.Middlewares{h.Guards.MemberAuth(api)},
	}, func(ctx context.Context, in *requestPath) (*httpx.Output[ConfirmSupportScreenshotUploadOutputBody], error) {
		userID, err := httpx.MemberID(ctx)
		if err != nil {
			return nil, err
		}
		f, err := uc.Run(ctx, userID, in.ID)
		if err != nil {
			return nil, err
		}
		return httpx.Wrap(ConfirmSupportScreenshotUploadOutputBody{
			File: SupportFile{ID: f.ID, FeatureType: f.FeatureType, Status: f.Status},
		}, nil)
	})
}
