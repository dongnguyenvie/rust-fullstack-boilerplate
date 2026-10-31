package http

import (
	"context"
	"net/http"
	"time"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/internal/enum"
	"api/middleware"
	"api/module/files/biz"
)

// CreatePresignedUploadBody is the request of createPresignedUpload.
type CreatePresignedUploadBody struct {
	Filename    string               `json:"filename" minLength:"1" maxLength:"255"`
	Folder      string               `json:"folder,omitempty" pattern:"^[a-zA-Z0-9/_-]{1,100}$"`
	ContentType string               `json:"contentType"`
	FileSize    int                  `json:"fileSize" minimum:"1" maximum:"20971520" doc:"Bytes"`
	FeatureType enum.FileFeatureType `json:"featureType" enum:"PROFILE_PHOTO,CHAT_PHOTO,CHAT_VOICE,PROFILE_VIDEO,VERIFICATION_SELFIE,SUPPORT_SCREENSHOT"`
	IsPublic    bool                 `json:"isPublic,omitempty"`
	ExpiresIn   int                  `json:"expiresIn,omitempty" minimum:"60" maximum:"3600" doc:"Seconds the upload URL lives"`
}

// PresignedUpload is a new file and where to PUT it.
type PresignedUpload struct {
	File      File              `json:"file"`
	UploadURL string            `json:"uploadUrl"`
	Method    string            `json:"method"`
	Headers   map[string]string `json:"headers,omitempty" doc:"Headers the PUT must carry"`
	ExpiresIn int               `json:"expiresIn"`
	ExpiresAt time.Time         `json:"expiresAt"`
}

// CreatePresignedUploadOutputBody is the response of createPresignedUpload.
type CreatePresignedUploadOutputBody struct {
	Upload PresignedUpload `json:"upload"`
}

type createPresignedUploadInput struct {
	Body CreatePresignedUploadBody
}

func (h *Handler) registerCreatePresignedUpload(api huma.API) {
	uc := biz.NewCreatePresignedUpload(h.Store, h.Deps)
	huma.Register(api, huma.Operation{
		OperationID: "createPresignedUpload", Method: http.MethodPost, Path: "/files/uploads",
		Summary: "Presign a direct upload", Tags: []string{tag}, Security: middleware.MemberSecurity,
		Middlewares: huma.Middlewares{h.Guards.MemberAuth(api)}, DefaultStatus: http.StatusCreated,
	}, func(ctx context.Context, in *createPresignedUploadInput) (*httpx.Output[CreatePresignedUploadOutputBody], error) {
		userID, err := httpx.MemberID(ctx)
		if err != nil {
			return nil, err
		}
		b := in.Body
		p, err := uc.Run(ctx, userID, biz.PresignInput{
			Filename: b.Filename, Folder: b.Folder, ContentType: b.ContentType, FileSize: b.FileSize,
			FeatureType: b.FeatureType, IsPublic: b.IsPublic, ExpiresIn: b.ExpiresIn,
		})
		if err != nil {
			return nil, err
		}
		return httpx.Wrap(CreatePresignedUploadOutputBody{Upload: PresignedUpload{
			File: fileOf(h.Deps, p.File), UploadURL: p.UploadURL, Method: p.Method, Headers: p.Headers,
			ExpiresIn: p.ExpiresIn, ExpiresAt: p.ExpiresAt,
		}}, nil)
	})
}
