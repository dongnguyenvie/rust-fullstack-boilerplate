package biz

import (
	"context"

	"api/common/dbtx"
	"api/internal/enum"
	"api/module/chats/model"
)

// delivered runs in the transaction that makes a message visible (a send, or a photo approved):
// chats.messageSent for notifications, matches and analytics commits with it; the realtime event
// to both members and the analytics event follow the commit.
func delivered(ctx context.Context, r reader, m model.Message, a Access) error {
	recipient := a.Other.UserID
	if a.Me.UserID != m.SenderID {
		recipient = a.Me.UserID
	}
	first := a.LastMessageID == nil
	dbtx.AfterCommit(ctx, func(ctx context.Context) {
		r.announce(ctx, m, []string{m.SenderID, recipient}, false)
		if first {
			typ := "text"
			if m.Kind == enum.MessageKindPhoto {
				typ = "photo"
			}
			r.d.Analytics.Capture(m.SenderID, "first_message_sent", map[string]any{"type": typ})
		}
	})
	var preview *string
	if m.Text != nil {
		runes := []rune(*m.Text)
		if len(runes) > model.PushPreviewMax {
			runes = runes[:model.PushPreviewMax]
		}
		preview = ptr(string(runes))
	}
	return r.d.Events.Publish(ctx, model.TopicMessageSent, model.MessageSentEvent{
		MessageID: m.ID, ConversationID: m.ConversationID, MatchID: a.MatchID, SenderID: m.SenderID,
		RecipientID: recipient, Kind: m.Kind, Text: preview, First: first, CreatedAt: m.CreatedAt,
	})
}
