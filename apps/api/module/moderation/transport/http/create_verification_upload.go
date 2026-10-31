package http

import (
	"context"
	"time"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	verificationbiz "api/module/moderation/verification/biz"
)

// VerificationUploadInput asks for the selfie slot (MOD-60).
type VerificationUploadInput struct {
	ID   string `path:"id" format:"uuid"`
	Body struct {
		ContentType string `json:"contentType" enum:"image/jpeg,image/png,image/webp,image/heic"`
		SizeBytes   int    `json:"sizeBytes" minimum:"1" maximum:"10485760"`
	}
}

// VerificationUpload is the presigned PUT of the selfie.
type VerificationUpload struct {
	UploadID  string    `json:"uploadId"`
	UploadURL string    `json:"uploadUrl"`
	ExpiresAt time.Time `json:"expiresAt"`
}

// VerificationUploadOutput is the body of createVerificationUpload.
type VerificationUploadOutput struct {
	Upload VerificationUpload `json:"upload"`
}

func (h *Handler) registerCreateVerificationUpload(api huma.API) {
	uc := verificationbiz.NewCreateVerificationUpload(h.VerificationStore, h.VerificationDeps)
	huma.Register(api, h.memberOp(api, "createVerificationUpload", post, "/verification/{id}/upload", "A presigned PUT for the selfie (MOD-60)"),
		func(ctx context.Context, in *VerificationUploadInput) (*httpx.Output[VerificationUploadOutput], error) {
			userID, err := httpx.MemberID(ctx)
			if err != nil {
				return nil, err
			}
			s, err := uc.Run(ctx, userID, in.ID, in.Body.ContentType, in.Body.SizeBytes)
			return httpx.Wrap(VerificationUploadOutput{Upload: VerificationUpload{UploadID: s.UploadID, UploadURL: s.UploadURL, ExpiresAt: s.ExpiresAt}}, err)
		})
}
