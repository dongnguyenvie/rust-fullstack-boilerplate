package http

import (
	"context"

	"github.com/danielgtaylor/huma/v2"

	"api/internal/enum"
	"api/module/moderation/biz"
)

// NoticesOutput is the body of myModerationNotices (MOD-33).
type NoticesOutput struct {
	Notices []biz.Notice `json:"notices"`
}

// VerificationOutput is the body of myVerification and submitVerification.
type VerificationOutput struct {
	Verification biz.MyVerification `json:"verification"`
}

// StartVerificationOutput is the body of startVerification.
type StartVerificationOutput struct {
	Request biz.VerificationStart `json:"request"`
}

// VerificationUploadInput asks for the selfie slot (MOD-60).
type VerificationUploadInput struct {
	ID   string `path:"id" format:"uuid"`
	Body struct {
		ContentType string `json:"contentType" enum:"image/jpeg,image/png,image/webp,image/heic"`
		SizeBytes   int    `json:"sizeBytes" minimum:"1" maximum:"10485760"`
	}
}

// VerificationUploadOutput is the body of createVerificationUpload.
type VerificationUploadOutput struct {
	Upload biz.VerificationUpload `json:"upload"`
}

type idPath struct {
	ID string `path:"id" format:"uuid"`
}

func (h *Handler) registerMember(api huma.API) {
	huma.Register(api, h.memberOp(api, "myModerationNotices", get, "/moderation/notices", "Warnings and cleared-content notices not yet acknowledged, oldest first (MOD-33)"),
		func(ctx context.Context, _ *struct{}) (*output[NoticesOutput], error) {
			userID, err := member(ctx)
			if err != nil {
				return nil, err
			}
			n, err := h.Svc.Notices(ctx, userID)
			if n == nil {
				n = []biz.Notice{}
			}
			return wrap(NoticesOutput{Notices: n}, err)
		})

	huma.Register(api, h.memberOp(api, "acknowledgeModerationNotice", post, "/moderation/notices/{id}/acknowledge", "The member's OK on a notice (MOD-37)"),
		func(ctx context.Context, in *idPath) (*output[ModerationOKOutput], error) {
			userID, err := member(ctx)
			if err != nil {
				return nil, err
			}
			return wrap(ModerationOKOutput{OK: true}, h.Svc.Acknowledge(ctx, userID, in.ID))
		})
}

func (h *Handler) registerVerification(api huma.API) {
	huma.Register(api, h.memberOp(api, "myVerification", get, "/verification", "The member's selfie verification state (MOD-63)"),
		func(ctx context.Context, _ *struct{}) (*output[VerificationOutput], error) {
			userID, err := member(ctx)
			if err != nil {
				return nil, err
			}
			v, err := h.Svc.MyVerification(ctx, userID)
			return wrap(VerificationOutput{Verification: v}, err)
		})

	huma.Register(api, h.memberOp(api, "startVerification", post, "/verification", "Opens a request with a random pose (MOD-60, MOD-61)"),
		func(ctx context.Context, _ *struct{}) (*output[StartVerificationOutput], error) {
			userID, err := member(ctx)
			if err != nil {
				return nil, err
			}
			r, err := h.Svc.StartVerification(ctx, userID)
			return wrap(StartVerificationOutput{Request: r}, err)
		})

	huma.Register(api, h.memberOp(api, "createVerificationUpload", post, "/verification/{id}/upload", "A presigned PUT for the selfie (MOD-60)"),
		func(ctx context.Context, in *VerificationUploadInput) (*output[VerificationUploadOutput], error) {
			userID, err := member(ctx)
			if err != nil {
				return nil, err
			}
			u, err := h.Svc.CreateVerificationUpload(ctx, userID, in.ID, in.Body.ContentType, in.Body.SizeBytes)
			return wrap(VerificationUploadOutput{Upload: u}, err)
		})

	huma.Register(api, h.memberOp(api, "submitVerification", post, "/verification/{id}/submit", "Confirms the selfie and makes the request pending (MOD-62). Idempotent"),
		func(ctx context.Context, in *idPath) (*output[VerificationOutput], error) {
			userID, err := member(ctx)
			if err != nil {
				return nil, err
			}
			v, err := h.Svc.SubmitVerification(ctx, userID, in.ID)
			return wrap(VerificationOutput{Verification: v}, err)
		})
}

// SubmitBanAppealInput is the appeal of a refused sign-in (MOD-82).
type SubmitBanAppealInput struct {
	Body struct {
		AppealToken string      `json:"appealToken" minLength:"1" maxLength:"200"`
		Message     string      `json:"message" doc:"20 to 2000 characters, trimmed"`
		Locale      enum.Locale `json:"locale,omitempty" enum:"en,vi"`
	}
}

// SubmittedAppealOutput is the body of submitBanAppeal.
type SubmittedAppealOutput struct {
	Appeal biz.SubmittedAppeal `json:"appeal"`
}

func (h *Handler) registerAppeals(api huma.API) {
	huma.Register(api, huma.Operation{
		OperationID: "submitBanAppeal", Method: post, Path: "/moderation/appeals", Tags: []string{tag},
		Summary: "Files an appeal against a ban or suspension with the token of the refused sign-in; no session (MOD-82). 5 per IP per hour",
	}, func(ctx context.Context, in *SubmitBanAppealInput) (*output[SubmittedAppealOutput], error) {
		a, err := h.Svc.SubmitAppeal(ctx, in.Body.AppealToken, in.Body.Message, string(in.Body.Locale))
		return wrap(SubmittedAppealOutput{Appeal: a}, err)
	})
}
