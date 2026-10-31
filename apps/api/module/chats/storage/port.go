package storage

import (
	"context"
	"slices"

	"api/common/dbtx"
	"api/module/chats/model"
)

// ConversationOfPair implements biz.Store.
func (s *Store) ConversationOfPair(ctx context.Context, a, b string) (string, error) {
	low, high := a, b
	if high < low {
		low, high = high, low
	}
	var ids []string
	err := dbtx.Conn(ctx, s.db).Raw(`
		SELECT c.id FROM conversations c
		JOIN matches m ON m.id = c.match_id
		WHERE m.user_low_id = ? AND m.user_high_id = ?
		ORDER BY c.created_at DESC LIMIT 1`, low, high).Scan(&ids).Error
	if err != nil || len(ids) == 0 {
		return "", err
	}
	return ids[0], nil
}

// LastMessages implements biz.Store.
func (s *Store) LastMessages(ctx context.Context, conversationID string, limit int) ([]model.Message, error) {
	var rows []model.Message
	err := dbtx.Conn(ctx, s.db).Where("conversation_id = ?", conversationID).Order("id DESC").Limit(limit).Find(&rows).Error
	slices.Reverse(rows)
	return rows, err
}
