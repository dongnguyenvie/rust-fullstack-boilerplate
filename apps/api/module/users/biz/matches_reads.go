package biz

import (
	"context"

	"api/internal/enum"
	"api/module/users/model"
	"api/module/users/port"
)

// MatchesReadsStore is what the matches reads need from storage.
type MatchesReadsStore interface {
	// FindUsers returns the users among ids (one query).
	FindUsers(ctx context.Context, ids []string) ([]model.User, error)
}

var _ port.MatchesReads = (*MatchesReads)(nil)

// MatchesReads answers the active and demo member reads (moderation's demo filter, ADM-40).
type MatchesReads struct{ store MatchesReadsStore }

// NewMatchesReads returns the reads.
func NewMatchesReads(store MatchesReadsStore, _ Deps) *MatchesReads {
	return &MatchesReads{store: store}
}

// ActiveAmong implements port.MatchesReads.
func (u *MatchesReads) ActiveAmong(ctx context.Context, ids []string) (map[string]bool, error) {
	return u.membersWhere(ctx, ids, func(m *model.User) bool {
		return m.Status == string(enum.MemberStatusActive) && m.DeletedAt == nil
	})
}

// DemoAmong implements port.MatchesReads.
func (u *MatchesReads) DemoAmong(ctx context.Context, ids []string) (map[string]bool, error) {
	return u.membersWhere(ctx, ids, func(m *model.User) bool { return m.IsDemo })
}

// membersWhere is the set of ids whose member matches keep (one query).
func (u *MatchesReads) membersWhere(ctx context.Context, ids []string, keep func(m *model.User) bool) (map[string]bool, error) {
	out := map[string]bool{}
	if len(ids) == 0 {
		return out, nil
	}
	rows, err := u.store.FindUsers(ctx, ids)
	for i := range rows {
		if keep(&rows[i]) {
			out[rows[i].ID] = true
		}
	}
	return out, err
}
