package storage

import (
	"context"
	"time"

	"api/common/dbtx"
	"api/module/chats/model"
)

// Members implements biz.CallsStore.
func (s *Store) Members(ctx context.Context, conversationID string) ([]model.Member, error) {
	var out []model.Member
	err := dbtx.Conn(ctx, s.db).Where("conversation_id = ?", conversationID).Find(&out).Error
	return out, err
}

// Member implements biz.MarkConversationReadStore.
func (s *Store) Member(ctx context.Context, conversationID, userID string) (*model.Member, error) {
	return dbtx.First[model.Member](dbtx.Conn(ctx, s.db).Where("conversation_id = ? AND user_id = ?", conversationID, userID))
}

// AdvanceRead implements biz.MarkConversationReadStore.
func (s *Store) AdvanceRead(ctx context.Context, conversationID, userID, messageID string, at time.Time) (bool, error) {
	res := dbtx.Conn(ctx, s.db).Model(&model.Member{}).
		Where("conversation_id = ? AND user_id = ? AND (last_read_message_id IS NULL OR last_read_message_id < ?)", conversationID, userID, messageID).
		Updates(map[string]any{"last_read_message_id": messageID, "last_read_at": at})
	return res.RowsAffected > 0, res.Error
}

// SetVideoCalls implements biz.SetVideoCallsStore.
func (s *Store) SetVideoCalls(ctx context.Context, conversationID, userID string, enabled bool) error {
	return dbtx.Conn(ctx, s.db).Model(&model.Member{}).Where("conversation_id = ? AND user_id = ?", conversationID, userID).
		Update("video_calls_enabled", enabled).Error
}
