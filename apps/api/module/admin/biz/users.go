package biz

import (
	"context"

	"api/common/apperror"
	"api/common/paging"
	"api/common/reqctx"
	"api/internal/enum"
	"api/module/admin/model"
	"api/module/admin/port"
)

// Users is the member search and detail of the console (ADM-8..12). The data belongs to other
// modules: the directory and the detail sections are wired by internal/app.
type Users struct {
	dir      port.UserDirectory
	sections []port.UserDetailSection
}

// NewUsers returns the member console use cases.
func NewUsers(dir port.UserDirectory, sections []port.UserDetailSection) *Users {
	return &Users{dir: dir, sections: sections}
}

func canSeePrivate(a reqctx.Admin) bool {
	return enum.RoleName(a.Role).Grants(enum.PermissionKeyUserReadPrivate)
}

// Search lists members; the email is masked without user:read_private.
func (s *Users) Search(ctx context.Context, a reqctx.Admin, q port.UserSearch) (paging.Page[port.UserListItem], error) {
	q.CanSeePrivate = canSeePrivate(a)
	return s.dir.Search(ctx, q)
}

// UserDetail is the detail page: one entry per section, by section name. The OpenAPI schema of
// Sections is built from the sections' shapes (SectionShapes), see the adminUser operation.
type UserDetail struct {
	ID       string         `json:"id"`
	Sections map[string]any `json:"sections" doc:"Account, member, profile, photos, subscription, activity, reports, sanctions, ban list and sessions: one entry per providing module"`
}

// SectionShape is the name and the zero value of one detail section.
type SectionShape struct {
	Name  string
	Shape any
}

// SectionShapes lists the sections in wiring order.
func (s *Users) SectionShapes() []SectionShape {
	out := make([]SectionShape, len(s.sections))
	for i, sec := range s.sections {
		out[i] = SectionShape{Name: sec.Name(), Shape: sec.Shape()}
	}
	return out
}

// Detail loads every section of a member.
func (s *Users) Detail(ctx context.Context, a reqctx.Admin, id string) (UserDetail, error) {
	ok, err := s.dir.Exists(ctx, id)
	if err != nil {
		return UserDetail{}, apperror.Internal(err)
	}
	if !ok {
		return UserDetail{}, model.ErrNotFound
	}
	private := canSeePrivate(a)
	out := UserDetail{ID: id, Sections: make(map[string]any, len(s.sections))}
	for _, sec := range s.sections {
		v, err := sec.Load(ctx, id, private)
		if err != nil {
			return UserDetail{}, err
		}
		out.Sections[sec.Name()] = v
	}
	return out, nil
}
