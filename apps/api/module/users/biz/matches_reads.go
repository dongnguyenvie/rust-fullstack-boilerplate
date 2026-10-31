package biz

import (
	"context"

	"api/internal/enum"
	"api/module/users/model"
	"api/module/users/port"
)

var _ port.MatchesReads = (*Service)(nil)

// ActiveAmong implements port.MatchesReads.
func (s *Service) ActiveAmong(ctx context.Context, ids []string) (map[string]bool, error) {
	return s.membersWhere(ctx, ids, func(u *model.User) bool {
		return u.Status == string(enum.MemberStatusActive) && u.DeletedAt == nil
	})
}

// DemoAmong implements port.MatchesReads.
func (s *Service) DemoAmong(ctx context.Context, ids []string) (map[string]bool, error) {
	return s.membersWhere(ctx, ids, func(u *model.User) bool { return u.IsDemo })
}

// membersWhere is the set of ids whose member matches keep (one query).
func (s *Service) membersWhere(ctx context.Context, ids []string, keep func(u *model.User) bool) (map[string]bool, error) {
	out := map[string]bool{}
	if len(ids) == 0 {
		return out, nil
	}
	rows, err := s.Store.FindUsers(ctx, ids)
	for i := range rows {
		if keep(&rows[i]) {
			out[rows[i].ID] = true
		}
	}
	return out, err
}
