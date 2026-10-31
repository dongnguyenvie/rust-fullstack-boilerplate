package biz

import (
	"context"
	"time"

	"api/internal/enum"
	"api/module/chats/model"
)

// UnsendMessageStore is what unsending needs from storage.
type UnsendMessageStore interface {
	ReaderStore
	Message(ctx context.Context, id string) (*model.Message, error)
	// MarkUnsent sets unsent_at and returns the message.
	MarkUnsent(ctx context.Context, id string, at time.Time) (model.Message, error)
}

// UnsendMessage is CHA-90..92: hides the content of the caller's own message for both members
// within 15 minutes. The row keeps it for report evidence (CHA-93).
type UnsendMessage struct {
	store  UnsendMessageStore
	reader reader
	d      Deps
}

// NewUnsendMessage returns the use case.
func NewUnsendMessage(store UnsendMessageStore, d Deps) *UnsendMessage {
	return &UnsendMessage{store: store, reader: newReader(store, d), d: d}
}

// Run unsends the message; an unsent one comes back unchanged, after the window UNSEND_EXPIRED.
func (u *UnsendMessage) Run(ctx context.Context, userID, messageID string) (MessageView, error) {
	m, err := u.store.Message(ctx, messageID)
	if err != nil {
		return MessageView{}, err
	}
	// CHA-114: a call log entry is never unsendable.
	if m == nil || m.SenderID != userID || m.DeletedAt != nil || m.Kind == enum.MessageKindCall {
		return MessageView{}, model.ErrNotFound
	}
	a, err := u.reader.access(ctx, userID, m.ConversationID)
	if err != nil {
		return MessageView{}, err
	}
	if m.UnsentAt != nil {
		return u.reader.message(ctx, *m, userID, a.Other.LastReadMessageID), nil
	}
	now := u.d.Clock.Now()
	if now.Sub(m.CreatedAt) > model.UnsendWindow {
		return MessageView{}, model.ErrUnsendExpired
	}
	updated, err := u.store.MarkUnsent(ctx, messageID, now)
	if err != nil {
		return MessageView{}, err
	}
	// A photo still in screening was never shown to the recipient; only the sender's devices need it.
	recipients := []string{userID, a.Other.UserID}
	if m.PhotoStatus != nil && *m.PhotoStatus == enum.PhotoModerationStatusPending {
		recipients = recipients[:1]
	}
	u.reader.announce(ctx, updated, recipients, true)
	return u.reader.message(ctx, updated, userID, a.Other.LastReadMessageID), nil
}
