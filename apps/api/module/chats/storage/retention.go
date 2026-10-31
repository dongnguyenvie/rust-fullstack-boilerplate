package storage

import (
	"context"
	"time"

	"api/common/dbtx"
	"api/module/chats/biz"
	"api/module/chats/model"
)

// UnsentToScrub implements biz.Store.
func (s *Store) UnsentToScrub(ctx context.Context, cutoff time.Time, limit int) ([]model.Message, error) {
	var out []model.Message
	err := dbtx.Conn(ctx, s.db).Where("unsent_at < ? AND scrubbed_at IS NULL", cutoff).Limit(limit).Find(&out).Error
	return out, err
}

// ScrubMessages implements biz.Store.
func (s *Store) ScrubMessages(ctx context.Context, ids []string, at time.Time) error {
	return dbtx.Conn(ctx, s.db).Model(&model.Message{}).Where("id IN ?", ids).Updates(map[string]any{
		"scrubbed_at": at, "text": nil,
		"photo_file_id": nil, "photo_key": nil, "photo_bucket": nil,
		"gif_provider": nil, "gif_id": nil, "gif_url": nil, "gif_still_url": nil, "gif_width": nil, "gif_height": nil,
		"voice_file_id": nil, "voice_key": nil, "voice_bucket": nil, "voice_waveform": model.Ints{},
	}).Error
}

// ClosedBefore implements biz.Store.
func (s *Store) ClosedBefore(ctx context.Context, cutoff time.Time, limit int) ([]string, error) {
	var ids []string
	err := dbtx.Conn(ctx, s.db).Model(&model.Conversation{}).Where("closed_at < ?", cutoff).Limit(limit).Pluck("id", &ids).Error
	return ids, err
}

// MessageFiles implements biz.Store.
func (s *Store) MessageFiles(ctx context.Context, conversationIDs []string) ([]string, error) {
	var rows []struct{ PhotoFileID, VoiceFileID *string }
	err := dbtx.Conn(ctx, s.db).Model(&model.Message{}).Select("photo_file_id, voice_file_id").
		Where("conversation_id IN ? AND (photo_file_id IS NOT NULL OR voice_file_id IS NOT NULL)", conversationIDs).
		Scan(&rows).Error
	var out []string
	for _, r := range rows {
		for _, f := range []*string{r.PhotoFileID, r.VoiceFileID} {
			if f != nil {
				out = append(out, *f)
			}
		}
	}
	return out, err
}

// DeleteConversations implements biz.Store.
func (s *Store) DeleteConversations(ctx context.Context, ids []string) error {
	return dbtx.Conn(ctx, s.db).Where("id IN ?", ids).Delete(&model.Conversation{}).Error
}

// Admin.

// CountMessages implements biz.Store.
func (s *Store) CountMessages(ctx context.Context, start, end time.Time) (int, error) {
	var n int64
	err := dbtx.Conn(ctx, s.db).Model(&model.Message{}).
		Where("created_at >= ? AND created_at < ?", start, end).
		Where("NOT EXISTS (SELECT 1 FROM users d WHERE d.id = messages.sender_id AND d.is_demo)").
		Count(&n).Error
	return int(n), err
}

// CountFirstMessages implements biz.Store: conversations with a message that day and none before.
func (s *Store) CountFirstMessages(ctx context.Context, start, end time.Time) (int, error) {
	var n int
	err := dbtx.Conn(ctx, s.db).Raw(`SELECT count(*)::int FROM (
	    SELECT DISTINCT m.conversation_id FROM messages m
	     WHERE m.created_at >= ? AND m.created_at < ?
	       AND NOT EXISTS (SELECT 1 FROM users d WHERE d.id = m.sender_id AND d.is_demo)
	  ) today
	  WHERE NOT EXISTS (SELECT 1 FROM messages earlier WHERE earlier.conversation_id = today.conversation_id AND earlier.created_at < ?)`,
		start, end, start).Scan(&n).Error
	return n, err
}

// ChatStats implements biz.Store.
func (s *Store) ChatStats(ctx context.Context, userID string) (biz.ChatStats, error) {
	var out biz.ChatStats
	err := dbtx.Conn(ctx, s.db).Raw(`SELECT
		    (SELECT count(*)::int FROM messages WHERE sender_id = ?) AS messages_sent,
		    (SELECT count(*)::int FROM conversation_members cm JOIN conversations c ON c.id = cm.conversation_id
		      WHERE cm.user_id = ? AND c.closed_at IS NULL) AS open_conversations,
		    (SELECT count(*)::int FROM conversation_members cm JOIN conversations c ON c.id = cm.conversation_id
		      WHERE cm.user_id = ? AND c.closed_at IS NOT NULL) AS closed_conversations,
		    (SELECT count(*)::int FROM call_sessions WHERE caller_id = ?) AS calls_made,
		    (SELECT count(*)::int FROM call_sessions WHERE callee_id = ?) AS calls_received`,
		userID, userID, userID, userID, userID).Scan(&out).Error
	return out, err
}
