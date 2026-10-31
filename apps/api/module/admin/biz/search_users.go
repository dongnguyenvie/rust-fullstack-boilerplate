package biz

import (
	"context"

	"api/common/paging"
	"api/common/reqctx"
	"api/internal/enum"
	"api/module/admin/port"
)

// SearchUsers is the member search of the console (ADM-8, `user:read`); the data belongs to the
// users module (Deps.Users).
type SearchUsers struct{ d Deps }

// NewSearchUsers returns the use case. It reads no table of its own.
func NewSearchUsers(d Deps) *SearchUsers { return &SearchUsers{d: d} }

func canSeePrivate(a reqctx.Admin) bool {
	return enum.RoleName(a.Role).Grants(enum.PermissionKeyUserReadPrivate)
}

// Run lists members; the email is masked without user:read_private.
func (u *SearchUsers) Run(ctx context.Context, a reqctx.Admin, q port.UserSearch) (paging.Page[port.UserListItem], error) {
	q.CanSeePrivate = canSeePrivate(a)
	return u.d.Users.Search(ctx, q)
}
