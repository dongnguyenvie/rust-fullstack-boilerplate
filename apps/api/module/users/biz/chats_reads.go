package biz

import (
	"context"

	"api/internal/enum"
	"api/module/users/port"
)

var _ port.ChatsReads = (*Service)(nil)

// ChatMembers implements port.ChatsReads.
func (s *Service) ChatMembers(ctx context.Context, ids []string) (map[string]port.ChatMember, error) {
	out := map[string]port.ChatMember{}
	if len(ids) == 0 {
		return out, nil
	}
	rows, err := s.Store.FindUsers(ctx, ids)
	for _, u := range rows {
		out[u.ID] = port.ChatMember{Status: enum.MemberStatus(u.Status), FirstName: u.FirstName, Locale: u.Locale, IsDemo: u.IsDemo}
	}
	return out, err
}
