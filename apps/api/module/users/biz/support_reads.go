package biz

import (
	"context"

	"api/module/users/model"
	"api/module/users/port"
)

// SupportReadsStore is what the support reads need from storage.
type SupportReadsStore interface {
	// FindUsers returns the users among ids (one query).
	FindUsers(ctx context.Context, ids []string) ([]model.User, error)
}

var _ port.SupportReads = (*SupportReads)(nil)

// SupportReads answers the support module's member reads (APP-20).
type SupportReads struct{ store SupportReadsStore }

// NewSupportReads returns the reads.
func NewSupportReads(store SupportReadsStore, _ Deps) *SupportReads {
	return &SupportReads{store: store}
}

// Members implements port.SupportReads.
func (u *SupportReads) Members(ctx context.Context, ids []string) (map[string]port.SupportMember, error) {
	out := map[string]port.SupportMember{}
	if len(ids) == 0 {
		return out, nil
	}
	rows, err := u.store.FindUsers(ctx, ids)
	for i := range rows {
		m := port.SupportMember{FirstName: rows[i].FirstName}
		if rows[i].Email != "" {
			m.Email = &rows[i].Email
		}
		out[rows[i].ID] = m
	}
	return out, err
}
