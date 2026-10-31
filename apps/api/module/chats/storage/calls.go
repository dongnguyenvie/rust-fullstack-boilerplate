package storage

import (
	"context"
	"sort"
	"time"

	"gorm.io/gorm"

	"api/common/dbtx"
	"api/internal/enum"
	"api/module/chats/biz"
	"api/module/chats/model"
)

// SetVideoCalls implements biz.Store.
func (s *Store) SetVideoCalls(ctx context.Context, conversationID, userID string, enabled bool) error {
	return dbtx.Conn(ctx, s.db).Model(&model.Member{}).Where("conversation_id = ? AND user_id = ?", conversationID, userID).
		Update("video_calls_enabled", enabled).Error
}

// CreateCall implements biz.Store: one active call per member (CHA-109); both members are locked
// in id order, so two crossing starts serialize.
func (s *Store) CreateCall(ctx context.Context, c model.CallSession) error {
	ids := []string{c.CallerID, c.CalleeID}
	sort.Strings(ids)
	return dbtx.Conn(ctx, s.db).Transaction(func(tx *gorm.DB) error {
		for _, id := range ids {
			if err := tx.Exec("SELECT pg_advisory_xact_lock(hashtext(?))", "call:"+id).Error; err != nil {
				return err
			}
		}
		var busy int64
		if err := tx.Model(&model.CallSession{}).
			Where("status IN ? AND (caller_id IN ? OR callee_id IN ?)", activeCallStatuses(), ids, ids).
			Count(&busy).Error; err != nil {
			return err
		}
		if busy > 0 {
			return biz.ErrCallBusy
		}
		return tx.Create(&c).Error
	})
}

// Call implements biz.Store.
func (s *Store) Call(ctx context.Context, id string) (model.CallSession, bool, error) {
	var rows []model.CallSession
	err := dbtx.Conn(ctx, s.db).Where("id = ?", id).Limit(1).Find(&rows).Error
	if err != nil || len(rows) == 0 {
		return model.CallSession{}, false, err
	}
	return rows[0], true, nil
}

// ActiveCallsOf implements biz.Store.
func (s *Store) ActiveCallsOf(ctx context.Context, userIDs []string) ([]model.CallSession, error) {
	var out []model.CallSession
	err := dbtx.Conn(ctx, s.db).Where("status IN ? AND (caller_id IN ? OR callee_id IN ?)", activeCallStatuses(), userIDs, userIDs).
		Order("created_at DESC").Find(&out).Error
	return out, err
}

// ActiveCallsOfConversation implements biz.Store.
func (s *Store) ActiveCallsOfConversation(ctx context.Context, conversationID string) ([]model.CallSession, error) {
	var out []model.CallSession
	err := dbtx.Conn(ctx, s.db).Where("conversation_id = ? AND status IN ?", conversationID, activeCallStatuses()).Find(&out).Error
	return out, err
}

// ActiveCallsOfMatch implements biz.Store.
func (s *Store) ActiveCallsOfMatch(ctx context.Context, matchID string) ([]model.CallSession, error) {
	var out []model.CallSession
	err := dbtx.Conn(ctx, s.db).Where("status IN ?", activeCallStatuses()).
		Where("conversation_id IN (?)", dbtx.Conn(ctx, s.db).Model(&model.Conversation{}).Select("id").Where("match_id = ?", matchID)).
		Find(&out).Error
	return out, err
}

// AnswerCall implements biz.Store.
func (s *Store) AnswerCall(ctx context.Context, id string, at time.Time) (bool, error) {
	res := dbtx.Conn(ctx, s.db).Model(&model.CallSession{}).Where("id = ? AND status = ?", id, enum.CallStatusRinging).
		Updates(map[string]any{"status": enum.CallStatusOngoing, "answered_at": at, "last_alive_at": at, "updated_at": at})
	return res.RowsAffected > 0, res.Error
}

// FinishCall implements biz.Store.
func (s *Store) FinishCall(ctx context.Context, id string, status enum.CallStatus, reason *enum.CallEndReason, endedAt time.Time) (bool, error) {
	res := dbtx.Conn(ctx, s.db).Model(&model.CallSession{}).Where("id = ? AND status IN ?", id, activeCallStatuses()).
		Updates(map[string]any{"status": status, "end_reason": reason, "ended_at": endedAt, "updated_at": time.Now().UTC()})
	return res.RowsAffected > 0, res.Error
}

// TouchCall implements biz.Store.
func (s *Store) TouchCall(ctx context.Context, id string, at time.Time) (bool, error) {
	res := dbtx.Conn(ctx, s.db).Model(&model.CallSession{}).Where("id = ? AND status = ?", id, enum.CallStatusOngoing).
		Updates(map[string]any{"last_alive_at": at, "updated_at": at})
	return res.RowsAffected > 0, res.Error
}

// FirstName implements biz.Store.
func (s *Store) FirstName(ctx context.Context, userID string) (string, error) {
	var rows []struct{ FirstName *string }
	err := dbtx.Conn(ctx, s.db).Table("users").Select("first_name").Where("id = ?", userID).Limit(1).Find(&rows).Error
	if err != nil || len(rows) == 0 || rows[0].FirstName == nil {
		return "", err
	}
	return *rows[0].FirstName, nil
}
