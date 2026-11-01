package http

import (
	"context"
	"log/slog"

	"api/component/realtime"
	"api/module/chats/biz"
	"api/module/chats/model"
)

// Realtime payloads (the `data` of the envelopes on GET /v1/realtime, ENG-38), one per event
// type; module.go lists them for the realtime module's documentation. Every event goes to the
// member's own connections only, the member's other devices included, and the client filters by
// conversationId where it watches one conversation.

// ChatMessageData is messageAdded (CHA-13) and messageUnsent (CHA-92, the placeholder replaces
// the message by id).
type ChatMessageData struct {
	Message ChatMessage `json:"message"`
}

// ChatTypingData is typingChanged (CHA-19): the other member's typing state.
type ChatTypingData struct {
	ConversationID string `json:"conversationId"`
	UserID         string `json:"userId"`
	IsTyping       bool   `json:"isTyping"`
}

// ChatReadData is conversationRead (CHA-17), the member's own receipts included.
type ChatReadData struct {
	Receipt ChatReadReceipt `json:"receipt"`
}

// Announcer implements biz.Announcer on the realtime component: it maps the views to the frames
// documented on GET /v1/realtime.
type Announcer struct {
	rt  realtime.Sender
	log *slog.Logger
}

// NewAnnouncer returns the announcer.
func NewAnnouncer(rt realtime.Sender, log *slog.Logger) *Announcer {
	return &Announcer{rt: rt, log: log}
}

var _ biz.Announcer = (*Announcer)(nil)

// MessageAdded implements biz.Announcer.
func (a *Announcer) MessageAdded(ctx context.Context, userID string, m biz.MessageView) {
	a.send(ctx, userID, model.EventMessageAdded, ChatMessageData{Message: chatMessageOf(m)})
}

// MessageUnsent implements biz.Announcer.
func (a *Announcer) MessageUnsent(ctx context.Context, userID string, m biz.MessageView) {
	a.send(ctx, userID, model.EventMessageUnsent, ChatMessageData{Message: chatMessageOf(m)})
}

// TypingChanged implements biz.Announcer.
func (a *Announcer) TypingChanged(ctx context.Context, userID string, t biz.TypingChange) {
	a.send(ctx, userID, model.EventTypingChanged, ChatTypingData{ConversationID: t.ConversationID, UserID: t.UserID, IsTyping: t.IsTyping})
}

// ConversationRead implements biz.Announcer.
func (a *Announcer) ConversationRead(ctx context.Context, userID string, r biz.ReadReceipt) {
	a.send(ctx, userID, model.EventConversationRead, ChatReadData{Receipt: chatReadReceiptOf(r)})
}

// send is best effort and outlives the request: a failure is logged, and a member without an
// open app gets the push instead.
func (a *Announcer) send(ctx context.Context, userID, typ string, data any) {
	e, err := realtime.NewEnvelope(typ, data)
	if err == nil {
		err = a.rt.SendToUser(context.WithoutCancel(ctx), userID, e)
	}
	if err != nil {
		a.log.WarnContext(ctx, "chats: realtime send failed", "type", typ, "err", err)
	}
}
