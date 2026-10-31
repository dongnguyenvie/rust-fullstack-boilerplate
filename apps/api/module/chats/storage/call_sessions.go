package storage

import (
	"context"
	"sort"
	"time"

	"api/common/dbtx"
	"api/internal/enum"
	"api/module/chats/biz"
	"api/module/chats/model"
)

func activeCallStatuses() []string {
	return []string{string(enum.CallStatusRinging), string(enum.CallStatusOngoing)}
}

// CreateCall implements biz.StartCallStore: one active call per member (CHA-109); both members
// are locked in id order, so two crossing starts serialize.
func (s *Store) CreateCall(ctx context.Context, c model.CallSession) error {
	ids := []string{c.CallerID, c.CalleeID}
	sort.Strings(ids)
	return dbtx.Run(ctx, s.db, func(ctx context.Context) error {
		tx := dbtx.Conn(ctx, s.db)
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

// Call implements biz.CallsStore.
func (s *Store) Call(ctx context.Context, id string) (*model.CallSession, error) {
	return dbtx.First[model.CallSession](dbtx.Conn(ctx, s.db).Where("id = ?", id))
}

// ActiveCallsOf implements biz.CallsStore.
func (s *Store) ActiveCallsOf(ctx context.Context, userIDs []string) ([]model.CallSession, error) {
	var out []model.CallSession
	err := dbtx.Conn(ctx, s.db).Where("status IN ? AND (caller_id IN ? OR callee_id IN ?)", activeCallStatuses(), userIDs, userIDs).
		Order("created_at DESC").Find(&out).Error
	return out, err
}

// ActiveCallsOfConversation implements biz.SetVideoCallsStore.
func (s *Store) ActiveCallsOfConversation(ctx context.Context, conversationID string) ([]model.CallSession, error) {
	var out []model.CallSession
	err := dbtx.Conn(ctx, s.db).Where("conversation_id = ? AND status IN ?", conversationID, activeCallStatuses()).Find(&out).Error
	return out, err
}

// ActiveCallsOfMatch implements biz.OnMatchUnmatchedStore.
func (s *Store) ActiveCallsOfMatch(ctx context.Context, matchID string) ([]model.CallSession, error) {
	var out []model.CallSession
	err := dbtx.Conn(ctx, s.db).Where("status IN ?", activeCallStatuses()).
		Where("conversation_id IN (?)", dbtx.Conn(ctx, s.db).Model(&model.Conversation{}).Select("id").Where("match_id = ?", matchID)).
		Find(&out).Error
	return out, err
}

// AnswerCall implements biz.AnswerCallStore.
func (s *Store) AnswerCall(ctx context.Context, id string, at time.Time) (bool, error) {
	res := dbtx.Conn(ctx, s.db).Model(&model.CallSession{}).Where("id = ? AND status = ?", id, enum.CallStatusRinging).
		Updates(map[string]any{"status": enum.CallStatusOngoing, "answered_at": at, "last_alive_at": at, "updated_at": at})
	return res.RowsAffected > 0, res.Error
}

// FinishCall implements biz.CallsStore.
func (s *Store) FinishCall(ctx context.Context, id string, status enum.CallStatus, reason *enum.CallEndReason, endedAt time.Time) (bool, error) {
	res := dbtx.Conn(ctx, s.db).Model(&model.CallSession{}).Where("id = ? AND status IN ?", id, activeCallStatuses()).
		Updates(map[string]any{"status": status, "end_reason": reason, "ended_at": endedAt, "updated_at": time.Now().UTC()})
	return res.RowsAffected > 0, res.Error
}

// TouchCall implements biz.KeepCallAliveStore.
func (s *Store) TouchCall(ctx context.Context, id string, at time.Time) (bool, error) {
	res := dbtx.Conn(ctx, s.db).Model(&model.CallSession{}).Where("id = ? AND status = ?", id, enum.CallStatusOngoing).
		Updates(map[string]any{"last_alive_at": at, "updated_at": at})
	return res.RowsAffected > 0, res.Error
}
