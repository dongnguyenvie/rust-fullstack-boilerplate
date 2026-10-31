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

// AdminMemberInfo is the `member` section: the onboarding basics of the users row (the profile
// module adds bio, job title and interests in its own section).
type AdminMemberInfo struct {
	FirstName    *string
	Age          *int
	Birthday     *string
	Gender       *string
	Locale       *string
	InterestedIn []string
	Paused       bool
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
func (u *AdminMember) Run(ctx context.Context, userID string, canSeePrivate bool) (*AdminMemberInfo, error) {
	m, err := u.store.FindUser(ctx, userID)
	if err != nil || m == nil {
		return nil, err
	}
	info := AdminMemberInfo{InterestedIn: []string{}}
	if isDeleted(m) {
		return &info, nil
	}
	locale := m.Locale
	info.FirstName, info.Gender, info.Locale = m.FirstName, m.Gender, &locale
	info.InterestedIn = append(info.InterestedIn, m.InterestedIn...)
	info.Paused = m.Status == string(enum.MemberStatusPaused)
	if m.Birthday != nil {
		age := ageOn(*m.Birthday, u.d.Clock.Now())
		info.Age = &age
		if canSeePrivate {
			info.Birthday = dateOnly(m.Birthday)
		}
	}
	return &info, nil
}
