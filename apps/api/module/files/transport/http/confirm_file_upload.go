package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/common/ids"
	"api/middleware"
	"api/module/files/biz"
	"api/module/files/model"
)

// ConfirmFileUploadOutputBody is the response of confirmFileUpload.
type ConfirmFileUploadOutputBody struct {
	File File `json:"file"`
}

type confirmFileUploadInput struct {
	ID string `path:"id" format:"uuid"`
}

func (h *Handler) registerConfirmFileUpload(api huma.API) {
	uc := biz.NewConfirmUpload(h.Store, h.Deps)
	huma.Register(api, huma.Operation{
		OperationID: "confirmFileUpload", Method: http.MethodPost, Path: "/files/{id}/confirm",
		Summary: "Confirm that the bytes were uploaded", Tags: []string{tag}, Security: middleware.MemberSecurity,
		Middlewares: huma.Middlewares{h.Guards.MemberAuth(api)},
	}, func(ctx context.Context, in *confirmFileUploadInput) (*httpx.Output[ConfirmFileUploadOutputBody], error) {
		userID, err := httpx.MemberID(ctx)
		if err != nil {
			return nil, err
		}
		if !ids.Valid(in.ID) {
			return nil, model.ErrFileNotFound
		}
		f, err := uc.Run(ctx, in.ID, userID)
		if err != nil {
			return nil, err
		}
		return httpx.Wrap(ConfirmFileUploadOutputBody{File: fileOf(h.Deps, f)}, nil)
	})
}
