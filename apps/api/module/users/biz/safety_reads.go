package biz

import (
	"context"

	"api/internal/enum"
	"api/module/users/port"
)

var _ port.SafetyReads = (*SafetyReads)(nil)

// SafetyReads answers the safety module's member reads (SAF-1, SAF-13, SAF-49).
type SafetyReads struct{ members *Members }

// NewSafetyReads returns the reads.
func NewSafetyReads(store MembersStore, d Deps) *SafetyReads {
	return &SafetyReads{members: NewMembers(store, d)}
}

// Exists implements port.SafetyReads.
func (u *SafetyReads) Exists(ctx context.Context, id string) (bool, error) {
	a, ok, err := u.members.Account(ctx, id)
	return ok && !a.Purged, err
}

// Shown implements port.SafetyReads.
func (u *SafetyReads) Shown(ctx context.Context, ids []string) ([]port.Account, error) {
	rows, err := u.members.AccountsByID(ctx, ids)
	if err != nil {
		return nil, err
	}
	out := make([]port.Account, 0, len(rows))
	for _, a := range rows {
		switch enum.MemberStatus(a.Status) {
		case enum.MemberStatusSuspended, enum.MemberStatusBanned, enum.MemberStatusDeleted:
		default:
			out = append(out, a)
		}
	}
	return out, nil
}

// Identities implements port.SafetyReads.
func (u *SafetyReads) Identities(ctx context.Context, id string) (port.SafetyIdentities, error) {
	rows, err := u.members.IdentityValues(ctx, id)
	var out port.SafetyIdentities
	for _, r := range rows {
		switch r.Kind {
		case "phone":
			out.Phones = append(out.Phones, r.Value)
		case "email":
			out.Emails = append(out.Emails, r.Value)
		}
	}
	return out, err
}
