package storage

import (
	"context"
	"time"

	"api/common/dbtx"
	"api/internal/enum"
	"api/module/moderation/model"
)

// InsertBanEntries implements biz.Store: values already listed keep their original row (MOD-22).
func (s *Store) InsertBanEntries(ctx context.Context, rows []model.BanEntry) (int, error) {
	if len(rows) == 0 {
		return 0, nil
	}
	res := dbtx.Conn(ctx, s.db).Clauses(onConflictNothing).Create(&rows)
	return int(res.RowsAffected), res.Error
}

// DeleteBanEntriesOfBans implements biz.Store: restore removes the entries its bans wrote, except
// reason `underage` (MOD-18, MOD-22).
func (s *Store) DeleteBanEntriesOfBans(ctx context.Context, userID string) (int, error) {
	res := dbtx.Conn(ctx, s.db).Exec(`DELETE FROM ban_entries WHERE user_id = ? AND action_id IS NOT NULL AND reason <> ?
AND action_id IN (SELECT id FROM moderation_actions WHERE type = ?)`, userID, model.UnappealableReason, string(enum.ModerationActionTypeBan))
	return int(res.RowsAffected), res.Error
}

// FindBanEntry implements biz.Store: the oldest entry matching any hash.
func (s *Store) FindBanEntry(ctx context.Context, hashes []string) (*model.BanEntry, error) {
	return dbtx.First[model.BanEntry](dbtx.Conn(ctx, s.db).Where("value_hash IN ?", hashes).Order("created_at ASC"))
}

// BanEntries implements biz.Store: newest first.
func (s *Store) BanEntries(ctx context.Context, after *time.Time, afterID string, limit int) ([]model.BanEntry, error) {
	q := dbtx.Conn(ctx, s.db).Order("created_at DESC, id DESC").Limit(limit)
	if after != nil {
		q = q.Where("(created_at, id) < (?, ?)", *after, afterID)
	}
	return all[model.BanEntry](q)
}

// BanEntryByHash implements biz.Store.
func (s *Store) BanEntryByHash(ctx context.Context, hash string) (*model.BanEntry, error) {
	return dbtx.First[model.BanEntry](dbtx.Conn(ctx, s.db).Where("value_hash = ?", hash))
}

// BanEntryByID implements biz.Store.
func (s *Store) BanEntryByID(ctx context.Context, id string) (*model.BanEntry, error) {
	return dbtx.First[model.BanEntry](dbtx.Conn(ctx, s.db).Where("id = ?", id))
}

// DeleteBanEntry implements biz.Store.
func (s *Store) DeleteBanEntry(ctx context.Context, id string) error {
	return dbtx.Conn(ctx, s.db).Where("id = ?", id).Delete(&model.BanEntry{}).Error
}

// CountBanEntriesOfAction implements biz.Store.
func (s *Store) CountBanEntriesOfAction(ctx context.Context, actionIDs []string) (map[string]int, error) {
	out := map[string]int{}
	if len(actionIDs) == 0 {
		return out, nil
	}
	var rows []struct {
		ActionID string
		N        int
	}
	err := dbtx.Conn(ctx, s.db).Model(&model.BanEntry{}).Select("action_id, count(*) AS n").Where("action_id IN ?", actionIDs).Group("action_id").Scan(&rows).Error
	for _, r := range rows {
		out[r.ActionID] = r.N
	}
	return out, err
}
