package storage

import (
	"context"
	"time"

	"api/common/dbtx"
	"api/module/chats/biz"
	"api/module/chats/model"
)

// MessagesBySender implements biz.AdminCountsStore.
func (s *Store) MessagesBySender(ctx context.Context, start, end time.Time) (map[string]int, error) {
	var rows []struct {
		SenderID string
		N        int
	}
	err := dbtx.Conn(ctx, s.db).Model(&model.Message{}).Select("sender_id, count(*)::int AS n").
		Where("created_at >= ? AND created_at < ?", start, end).Group("sender_id").Scan(&rows).Error
	out := make(map[string]int, len(rows))
	for _, r := range rows {
		out[r.SenderID] = r.N
	}
	return out, err
}

// FirstMessageSenders implements biz.AdminCountsStore: conversations with a message in the window
// and none before it.
func (s *Store) FirstMessageSenders(ctx context.Context, start, end time.Time) (map[string][]string, error) {
	var rows []struct{ ConversationID, SenderID string }
	err := dbtx.Conn(ctx, s.db).Raw(`SELECT DISTINCT m.conversation_id::text AS conversation_id, m.sender_id::text AS sender_id
	    FROM messages m
	   WHERE m.created_at >= ? AND m.created_at < ?
	     AND NOT EXISTS (SELECT 1 FROM messages earlier WHERE earlier.conversation_id = m.conversation_id AND earlier.created_at < ?)`,
		start, end, start).Scan(&rows).Error
	out := map[string][]string{}
	for _, r := range rows {
		out[r.ConversationID] = append(out[r.ConversationID], r.SenderID)
	}
	return out, err
}

// ChatStats implements biz.AdminCountsStore.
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
