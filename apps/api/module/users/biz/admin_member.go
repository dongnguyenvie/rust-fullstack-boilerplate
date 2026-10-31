package biz

import (
	"context"

	"api/internal/enum"
	"api/module/users/model"
)

// AdminMemberStore is what the member section needs from storage.
type AdminMemberStore interface {
	FindUser(ctx context.Context, id string) (*model.User, error)
}

// AdminMemberInfo is the `member` section: the name and locale of the users row.
type AdminMemberInfo struct {
	FirstName *string
	Locale    *string
	Paused    bool
}

// AdminMember is the `member` section; empty for a deleted account (ADM-10).
type AdminMember struct {
	store AdminMemberStore
	d     Deps
}

// NewAdminMember returns the use case.
func NewAdminMember(store AdminMemberStore, d Deps) *AdminMember {
	return &AdminMember{store: store, d: d}
}

// Run loads the section; nil when there is no such member.
func (u *AdminMember) Run(ctx context.Context, userID string) (*AdminMemberInfo, error) {
	m, err := u.store.FindUser(ctx, userID)
	if err != nil || m == nil {
		return nil, err
	}
	info := AdminMemberInfo{}
	if isDeleted(m) {
		return &info, nil
	}
	locale := m.Locale
	info.FirstName, info.Locale = m.FirstName, &locale
	info.Paused = m.Status == string(enum.MemberStatusPaused)
	return &info, nil
}
