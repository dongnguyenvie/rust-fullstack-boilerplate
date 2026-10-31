package biz

import (
	"context"

	"api/module/support/model"
	usersport "api/module/users/port"
)

// Meta is the client of an admin request, for the audit log.
type Meta struct{ IP, UserAgent string }

// Row is a request with what the admin list adds to it.
type Row struct {
	model.Request
	Member        usersport.SupportMember
	AttachmentURL *string
}

// reader adds the requester's account and the signed screenshot URL to requests (QA-13); the
// shared step of submit, list, get and close.
type reader struct{ d Deps }

// member looks up the account of a signed-in request; zero when anonymous or on a read failure.
func (r reader) member(ctx context.Context, req model.Request) usersport.SupportMember {
	if req.UserID == nil {
		return usersport.SupportMember{}
	}
	m, err := r.d.Members.Members(ctx, []string{*req.UserID})
	if err != nil {
		return usersport.SupportMember{}
	}
	return m[*req.UserID]
}

func (r reader) row(ctx context.Context, req model.Request, m usersport.SupportMember) Row {
	out := Row{Request: req, Member: m}
	if req.AttachmentFileID != nil {
		if u, err := r.d.Files.ReadURL(ctx, *req.AttachmentFileID, model.AttachmentURLTTL); err == nil && u != "" {
			out.AttachmentURL = &u
		}
	}
	return out
}

// rows adds the account of signed-in requesters (one batch call) and the signed screenshot URLs.
func (r reader) rows(ctx context.Context, reqs []model.Request) []Row {
	var userIDs []string
	for _, q := range reqs {
		if q.UserID != nil {
			userIDs = append(userIDs, *q.UserID)
		}
	}
	members := map[string]usersport.SupportMember{}
	if len(userIDs) > 0 {
		if m, err := r.d.Members.Members(ctx, userIDs); err == nil {
			members = m
		}
	}
	out := make([]Row, len(reqs))
	for i, q := range reqs {
		var m usersport.SupportMember
		if q.UserID != nil {
			m = members[*q.UserID]
		}
		out[i] = r.row(ctx, q, m)
	}
	return out
}
