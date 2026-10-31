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

type submitStore interface {
	Create(ctx context.Context, r model.Request) error
	// Members returns the account email and first name by user id.
	Members(ctx context.Context, userIDs []string) (map[string]model.Member, error)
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

// Submit saves a request from a signed-in member (userID set) or from the website (userID empty,
// email required), claims the screenshot, and mails the inbox and the requester.
func (s *Service) Submit(ctx context.Context, userID string, in SubmitInput) (Row, error) {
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
		CreatedAt: s.clock.Now(),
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
		f, err := s.files.Get(ctx, in.AttachmentFileID, userID)
		if err != nil || f.FeatureType != enum.FileFeatureTypeSupportScreenshot {
			return Row{}, model.ErrInvalidAttachment
		}
		ok, err := s.files.Attach(ctx, in.AttachmentFileID, userID)
		if err != nil {
			return Row{}, err
		}
		if !ok {
			return Row{}, model.ErrInvalidAttachment
		}
		attached = true
		r.AttachmentFileID = &in.AttachmentFileID
	}
	if err := s.store.Create(ctx, r); err != nil {
		if attached {
			_ = s.files.Release(ctx, in.AttachmentFileID)
		}
		return Row{}, err
	}

	member := s.member(ctx, r)
	to := email
	if to == "" && member.Email != nil {
		to = *member.Email
	}
	s.mails.RequestReceived(ctx, r, to)
	return s.row(ctx, r, member), nil
}

// member looks up the account of a signed-in request; zero when anonymous or on a read failure.
func (s *Service) member(ctx context.Context, r model.Request) model.Member {
	if r.UserID == nil {
		return model.Member{}
	}
	m, err := s.store.Members(ctx, []string{*r.UserID})
	if err != nil {
		return model.Member{}
	}
	return m[*r.UserID]
}
