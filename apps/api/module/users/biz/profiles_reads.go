package biz

import (
	"context"

	"api/internal/enum"
	"api/module/users/port"
)

var _ port.ProfilesReads = (*ProfilesReads)(nil)

// ProfilesReads answers the profiles module's member reads (PRO-1, PRO-52).
type ProfilesReads struct{ members *Members }

// NewProfilesReads returns the reads.
func NewProfilesReads(store MembersStore, d Deps) *ProfilesReads {
	return &ProfilesReads{members: NewMembers(store, d)}
}

// Visible implements port.ProfilesReads.
func (u *ProfilesReads) Visible(ctx context.Context, ids []string) ([]port.Account, error) {
	rows, err := u.members.AccountsByID(ctx, ids)
	var out []port.Account
	for _, a := range rows {
		switch enum.MemberStatus(a.Status) {
		case enum.MemberStatusActive, enum.MemberStatusPaused, enum.MemberStatusHidden:
			out = append(out, a)
		}
	}
	return out, err
}

// Viewer implements port.ProfilesReads.
func (u *ProfilesReads) Viewer(ctx context.Context, id string) (port.Viewer, error) {
	a, _, err := u.members.Account(ctx, id)
	v := port.Viewer{Lat: a.Lat, Lng: a.Lng, Locale: a.Locale}
	if v.Locale == "" {
		v.Locale = string(enum.LocaleEn)
	}
	return v, err
}
