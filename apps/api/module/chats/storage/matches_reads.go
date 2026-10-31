package storage

import (
	"context"

	"api/common/dbtx"
	"api/module/chats/port"
)

var _ port.MatchesReadStore = (*Store)(nil)

// MatchesWithMessage implements port.MatchesReadStore.
func (s *Store) MatchesWithMessage(ctx context.Context, matchIDs []string) ([]string, error) {
	var out []string
	err := dbtx.Conn(ctx, s.db).Raw(`SELECT DISTINCT match_id FROM conversations WHERE match_id IN ? AND last_message_id IS NOT NULL`, matchIDs).
		Scan(&out).Error
	return out, err
}
