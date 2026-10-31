package storage

import (
	"context"

	"api/common/dbtx"
	"api/module/matches/biz"
	"api/module/matches/model"
)

// Export lists every match of the member, active or ended, oldest first.
func (s *Store) Export(ctx context.Context, userID string) ([]biz.ExportMatch, error) {
	var rows []model.Match
	err := dbtx.Conn(ctx, s.db).Where("user_low_id = ? OR user_high_id = ?", userID, userID).
		Order("created_at ASC").Find(&rows).Error
	out := make([]biz.ExportMatch, len(rows))
	for i, m := range rows {
		out[i] = biz.ExportMatch{
			ID: m.ID, OtherID: m.Other(userID), MatchedAt: m.CreatedAt, SuperLike: m.IsSuperLike,
			EndedAt: m.UnmatchedAt, EndedByMe: m.UnmatchedByID != nil && *m.UnmatchedByID == userID,
		}
	}
	return out, err
}
