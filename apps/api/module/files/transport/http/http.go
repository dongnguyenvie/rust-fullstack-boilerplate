// Package http is the REST operations of the files module.
package http

import (
	"context"
	nethttp "net/http"
	"time"

	"github.com/danielgtaylor/huma/v2"

	"api/common/apperror"
	"api/common/ids"
	"api/common/reqctx"
	"api/internal/enum"
	"api/middleware"
	"api/module/files/biz"
	"api/module/files/model"
)

// Handler serves the files operations.
type Handler struct {
	Svc    *biz.Service
	Guards *middleware.Guards
}

// File is a file as clients see it.
type File struct {
	ID           string               `json:"id"`
	Key          string               `json:"key"`
	Bucket       string               `json:"bucket"`
	OriginalName string               `json:"originalName"`
	ContentType  string               `json:"contentType"`
	Size         int                  `json:"size"`
	FeatureType  enum.FileFeatureType `json:"featureType" enum:"PROFILE_PHOTO,CHAT_PHOTO,CHAT_VOICE,PROFILE_VIDEO,VERIFICATION_SELFIE,SUPPORT_SCREENSHOT"`
	IsPublic     bool                 `json:"isPublic"`
	Status       enum.FileStatus      `json:"status" enum:"PENDING,UPLOADED,ATTACHED,DELETED"`
	URL          *string              `json:"url,omitempty" doc:"Public URL; only for public files"`
	ETag         *string              `json:"etag"`
}

// ToFile maps a row.
func (h *Handler) ToFile(f model.File) File {
	out := File{
		ID: f.ID, Key: f.StorageKey, Bucket: f.Bucket, OriginalName: f.OriginalName, ContentType: f.ContentType,
		Size: f.Size, FeatureType: f.FeatureType, IsPublic: f.IsPublic, Status: f.Status, ETag: f.ETag,
	}
	if u := h.Svc.PublicURL(f); u != "" {
		out.URL = &u
	}
	return out
}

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

// CreatePresignedUploadInput is the input of createPresignedUpload.
type CreatePresignedUploadInput struct {
	Body CreatePresignedUploadBody
}

// CreatePresignedUploadOutput is the output of createPresignedUpload.
type CreatePresignedUploadOutput struct {
	Body struct {
		Upload PresignedUpload `json:"upload"`
	}
}

// ConfirmFileUploadInput is the input of confirmFileUpload.
type ConfirmFileUploadInput struct {
	ID string `path:"id" format:"uuid"`
}

// ConfirmFileUploadOutput is the output of confirmFileUpload.
type ConfirmFileUploadOutput struct {
	Body struct {
		File File `json:"file"`
	}
}

func member(ctx context.Context) (reqctx.Member, error) {
	m, ok := reqctx.MemberFrom(ctx)
	if !ok {
		return m, apperror.Unauthenticated("sign-in required")
	}
	return m, nil
}

// Register adds the operations.
func (h *Handler) Register(api huma.API) {
	auth := huma.Middlewares{h.Guards.MemberAuth(api)}

	huma.Register(api, huma.Operation{
		OperationID: "createPresignedUpload", Method: nethttp.MethodPost, Path: "/files/uploads",
		Summary: "Presign a direct upload", Tags: []string{"files"}, Security: middleware.MemberSecurity,
		Middlewares: auth, DefaultStatus: nethttp.StatusCreated,
	}, func(ctx context.Context, in *CreatePresignedUploadInput) (*CreatePresignedUploadOutput, error) {
		m, err := member(ctx)
		if err != nil {
			return nil, err
		}
		b := in.Body
		p, err := h.Svc.CreatePresignedUpload(ctx, m.UserID, biz.PresignInput{
			Filename: b.Filename, Folder: b.Folder, ContentType: b.ContentType, FileSize: b.FileSize,
			FeatureType: b.FeatureType, IsPublic: b.IsPublic, ExpiresIn: b.ExpiresIn,
		})
		if err != nil {
			return nil, err
		}
		out := &CreatePresignedUploadOutput{}
		out.Body.Upload = h.ToUpload(p)
		return out, nil
	})

	huma.Register(api, huma.Operation{
		OperationID: "confirmFileUpload", Method: nethttp.MethodPost, Path: "/files/{id}/confirm",
		Summary: "Confirm that the bytes were uploaded", Tags: []string{"files"}, Security: middleware.MemberSecurity,
		Middlewares: auth,
	}, func(ctx context.Context, in *ConfirmFileUploadInput) (*ConfirmFileUploadOutput, error) {
		m, err := member(ctx)
		if err != nil {
			return nil, err
		}
		if !ids.Valid(in.ID) {
			return nil, model.ErrFileNotFound
		}
		f, err := h.Svc.ConfirmUpload(ctx, in.ID, m.UserID)
		if err != nil {
			return nil, err
		}
		out := &ConfirmFileUploadOutput{}
		out.Body.File = h.ToFile(f)
		return out, nil
	})

	// gen:operations
}

// ToUpload maps a presigned upload.
func (h *Handler) ToUpload(p biz.Presigned) PresignedUpload {
	return PresignedUpload{
		File: h.ToFile(p.File), UploadURL: p.UploadURL, Method: p.Method, Headers: p.Headers,
		ExpiresIn: p.ExpiresIn, ExpiresAt: p.ExpiresAt,
	}
}
