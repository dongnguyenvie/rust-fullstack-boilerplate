package biz

import (
	"context"

	"api/internal/enum"
	"api/module/notifications/model"
)

// OnMessageSent is new_message to the recipient.
type OnMessageSent struct{ q pushQueue }

// NewOnMessageSent returns the listener.
func NewOnMessageSent(d Deps) *OnMessageSent { return &OnMessageSent{q: newPushQueue(d)} }

// Run queues the push.
func (u *OnMessageSent) Run(ctx context.Context, e model.MessageSentEvent) error {
	text := ""
	if e.Text != nil {
		text = truncate(*e.Text, model.PreviewMax)
	}
	return u.q.enqueue(ctx, model.PushJob{
		Type: enum.NotificationTypeNewMessage, RecipientID: e.RecipientID, ActorID: e.SenderID,
		MatchID: e.MatchID, ConversationID: e.ConversationID, Text: text,
	}, "message-"+e.MessageID, 0)
}

func truncate(s string, n int) string {
	r := []rune(s)
	if len(r) <= n {
		return s
	}
	return string(r[:n])
}
