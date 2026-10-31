package storage

import (
	"context"
	"time"

	"api/common/dbtx"
	"api/internal/enum"
	"api/module/chats/model"
)

// Export implements biz.ExportStore: the messages the member sent that are neither deleted nor
// unsent, oldest first; only a text message carries its text.
func (s *Store) Export(ctx context.Context, userID string) ([]model.ExportMessage, error) {
	var rows []struct {
		ID             string
		ConversationID string
		RecipientID    string
		Kind           string
		Text           *string
		CreatedAt      time.Time
	}
	err := dbtx.Conn(ctx, s.db).Table("messages AS m").
		Select("m.id, m.conversation_id, CASE WHEN c.user_low_id = m.sender_id THEN c.user_high_id ELSE c.user_low_id END AS recipient_id, m.kind, m.text, m.created_at").
		Joins("JOIN conversations c ON c.id = m.conversation_id").
		Where("m.sender_id = ? AND m.deleted_at IS NULL AND m.unsent_at IS NULL", userID).
		Order("m.created_at ASC").Scan(&rows).Error
	out := make([]model.ExportMessage, len(rows))
	for i, r := range rows {
		out[i] = model.ExportMessage{ID: r.ID, ConversationID: r.ConversationID, RecipientID: r.RecipientID, Kind: r.Kind, SentAt: r.CreatedAt}
		if r.Kind == string(enum.MessageKindText) {
			out[i].Text = r.Text
		}
	}
	return out, err
}
