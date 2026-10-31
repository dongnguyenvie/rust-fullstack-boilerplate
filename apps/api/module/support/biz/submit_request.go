package biz

import (
	"context"
	"strings"
	"unicode/utf8"

	"api/common/apperror"
	"api/common/ids"
	"api/common/validate"
	"api/internal/enum"
	"api/module/support/model"
)

// SubmitRequestStore is what SubmitRequest needs from storage.
type SubmitRequestStore interface {
	Create(ctx context.Context, r model.Request) error
}

// SubmitInput is a support request.
type SubmitInput struct {
	Category         enum.SupportCategory
	Message          string
	Email            string
	AppVersion       string
	Platform         enum.DevicePlatform
	Locale           string
	AttachmentFileID string
}

// SubmitRequest saves a request from a signed-in member (userID set) or from the website (userID empty,
// email required), claims the screenshot, and mails the inbox and the requester.
type SubmitRequest struct {
	store SubmitRequestStore
	d     Deps
}

// NewSubmitRequest returns the use case.
func NewSubmitRequest(store SubmitRequestStore, d Deps) *SubmitRequest {
	return &SubmitRequest{store: store, d: d}
}

// Run saves the request.
func (u *SubmitRequest) Run(ctx context.Context, userID string, in SubmitInput) (Row, error) {
	email := validate.NormalizeEmail(in.Email)
	if userID == "" && email == "" {
		return Row{}, model.ErrEmailRequired
	}
	if email != "" && !validate.Email(email) {
		return Row{}, apperror.BadRequest(apperror.CodeInvalidEmail, "")
	}
	msg := strings.TrimSpace(in.Message)
	if n := utf8.RuneCountInString(msg); n < model.MessageMin || n > model.MessageMax {
		return Row{}, apperror.BadRequest(apperror.CodeValidationFailed, "message must be 10 to 2000 characters")
	}

	r := model.Request{
		ID: ids.New(), Category: in.Category, Message: msg, Status: enum.SupportRequestStatusOpen,
		CreatedAt: u.d.Clock.Now(),
	}
	if userID != "" {
		r.UserID = &userID
	}
	if email != "" {
		r.Email = &email
	}
	for dst, v := range map[**string]string{&r.AppVersion: in.AppVersion, &r.Platform: string(in.Platform), &r.Locale: in.Locale} {
		if v != "" {
			v := v
			*dst = &v
		}
	}

	attached := false
	if in.AttachmentFileID != "" {
		// APP-20b: a confirmed screenshot upload of this member, claimed once.
		if userID == "" {
			return Row{}, model.ErrInvalidAttachment
		}
		f, err := u.d.Files.Get(ctx, in.AttachmentFileID, userID)
		if err != nil || f.FeatureType != enum.FileFeatureTypeSupportScreenshot {
			return Row{}, model.ErrInvalidAttachment
		}
		ok, err := u.d.Files.Attach(ctx, in.AttachmentFileID, userID)
		if err != nil {
			return Row{}, err
		}
		if !ok {
			return Row{}, model.ErrInvalidAttachment
		}
		attached = true
		r.AttachmentFileID = &in.AttachmentFileID
	}
	if err := u.store.Create(ctx, r); err != nil {
		if attached {
			_ = u.d.Files.Release(ctx, in.AttachmentFileID)
		}
		return Row{}, err
	}

	rd := reader{u.d}
	member := rd.member(ctx, r)
	to := email
	if to == "" && member.Email != nil {
		to = *member.Email
	}
	mails{u.d}.requestReceived(ctx, r, to)
	return rd.row(ctx, r, member), nil
}
