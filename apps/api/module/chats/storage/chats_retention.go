package storage

import (
	"context"
	"time"

	"api/common/dbtx"
	"api/module/chats/model"
)

// UnsentToScrub implements biz.ChatsRetentionStore.
func (s *Store) UnsentToScrub(ctx context.Context, cutoff time.Time, limit int) ([]model.Message, error) {
	var out []model.Message
	err := dbtx.Conn(ctx, s.db).Where("unsent_at < ? AND scrubbed_at IS NULL", cutoff).Limit(limit).Find(&out).Error
	return out, err
}

// ScrubMessages implements biz.ChatsRetentionStore.
func (s *Store) ScrubMessages(ctx context.Context, ids []string, at time.Time) error {
	return dbtx.Conn(ctx, s.db).Model(&model.Message{}).Where("id IN ?", ids).Updates(map[string]any{
		"scrubbed_at": at, "text": nil,
		"photo_file_id": nil, "photo_key": nil, "photo_bucket": nil,
	}).Error
}

// ClosedBefore implements biz.ChatsRetentionStore.
func (s *Store) ClosedBefore(ctx context.Context, cutoff time.Time, limit int) ([]string, error) {
	var ids []string
	err := dbtx.Conn(ctx, s.db).Model(&model.Conversation{}).Where("closed_at < ?", cutoff).Limit(limit).Pluck("id", &ids).Error
	return ids, err
}

// MessageFiles implements biz.ChatsRetentionStore.
func (s *Store) MessageFiles(ctx context.Context, conversationIDs []string) ([]string, error) {
	var out []string
	err := dbtx.Conn(ctx, s.db).Model(&model.Message{}).
		Where("conversation_id IN ? AND photo_file_id IS NOT NULL", conversationIDs).Pluck("photo_file_id", &out).Error
	return out, err
}

// DeleteConversations implements biz.ChatsRetentionStore.
func (s *Store) DeleteConversations(ctx context.Context, ids []string) error {
	return dbtx.Conn(ctx, s.db).Where("id IN ?", ids).Delete(&model.Conversation{}).Error
}
