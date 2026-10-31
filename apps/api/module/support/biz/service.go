// Package biz is the use cases of the support module: member requests with an optional
// screenshot, the admin inbox, and the mails around them.
package biz

import (
	"context"

	"api/common/clock"
	"api/component/audit"
	"api/module/files/port"
	"api/module/support/model"
)

// Store is what the use cases need from the database.
type Store interface {
	submitStore
	listStore
	closeStore
}

// Service is the support use cases.
type Service struct {
	store Store
	files port.Files
	mails *Mails
	audit audit.Writer
	clock clock.Clock
}

// New returns the service.
func New(store Store, files port.Files, mails *Mails, a audit.Writer, clk clock.Clock) *Service {
	return &Service{store: store, files: files, mails: mails, audit: a, clock: clk}
}

// Meta is the client of an admin request, for the audit log.
type Meta struct{ IP, UserAgent string }

// Row is a request with what the admin list adds to it.
type Row struct {
	model.Request
	Member        model.Member
	AttachmentURL *string
}

func (s *Service) row(ctx context.Context, r model.Request, m model.Member) Row {
	out := Row{Request: r, Member: m}
	if r.AttachmentFileID != nil {
		if u, err := s.files.ReadURL(ctx, *r.AttachmentFileID, model.AttachmentURLTTL); err == nil && u != "" {
			out.AttachmentURL = &u
		}
	}
	return out
}
