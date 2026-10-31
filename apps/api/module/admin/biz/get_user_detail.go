package biz

import (
	"context"

	"api/common/apperror"
	"api/common/reqctx"
	"api/module/admin/model"
)

// UserDetail is the detail page: one entry per section, by section name. The OpenAPI schema of
// Sections is built from the sections' shapes (Deps.Sections), see the adminUser operation.
type UserDetail struct {
	ID       string
	Sections map[string]any
}

// GetUserDetail loads every section of a member (ADM-9..12, `user:read`).
type GetUserDetail struct{ d Deps }

// NewGetUserDetail returns the use case. It reads no table of its own.
func NewGetUserDetail(d Deps) *GetUserDetail { return &GetUserDetail{d: d} }

// Run loads the sections of member id, or NOT_FOUND for an unknown or demo member.
func (u *GetUserDetail) Run(ctx context.Context, a reqctx.Admin, id string) (UserDetail, error) {
	ok, err := u.d.Users.Exists(ctx, id)
	if err != nil {
		return UserDetail{}, apperror.Internal(err)
	}
	if !ok {
		return UserDetail{}, model.ErrNotFound
	}
	private := canSeePrivate(a)
	out := UserDetail{ID: id, Sections: make(map[string]any, len(u.d.Sections))}
	for _, sec := range u.d.Sections {
		v, err := sec.Load(ctx, id, private)
		if err != nil {
			return UserDetail{}, err
		}
		out.Sections[sec.Name()] = v
	}
	return out, nil
}
