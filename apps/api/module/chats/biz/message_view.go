package biz

import (
	"context"
	"time"

	"api/internal/enum"
	"api/module/chats/model"
)

// MessageView is a message as one member sees it.
type MessageView struct {
	ID              string
	ConversationID  string
	SenderID        string
	Kind            enum.MessageKind
	Text            *string
	PhotoURL        *string
	UnsentAt        *time.Time
	UnsendableUntil *time.Time
	Mine            bool
	Status          *enum.MessageStatus
	ClientMessageID string
	CreatedAt       time.Time
}

// message is a stored message as viewerID sees it; otherLastRead is the other member's read
// position. Media URLs are signed here.
func (r reader) message(ctx context.Context, m model.Message, viewerID string, otherLastRead *string) MessageView {
	mine := m.SenderID == viewerID
	unsent := m.UnsentAt != nil
	out := MessageView{
		ID: m.ID, ConversationID: m.ConversationID, SenderID: m.SenderID, Kind: m.Kind,
		UnsentAt: m.UnsentAt, Mine: mine, ClientMessageID: m.ClientMessageID, CreatedAt: m.CreatedAt,
	}
	if mine {
		st := enum.MessageStatusSent
		switch {
		case m.PhotoStatus != nil && *m.PhotoStatus == enum.PhotoModerationStatusPending:
			st = enum.MessageStatusSending
		case otherLastRead != nil && *otherLastRead >= m.ID:
			st = enum.MessageStatusRead
		}
		out.Status = &st
		if !unsent {
			out.UnsendableUntil = ptr(m.CreatedAt.Add(model.UnsendWindow))
		}
	}
	if unsent {
		// CHA-91: an unsent message keeps its kind and nothing else, for both members.
		return out
	}
	out.Text = m.Text
	out.PhotoURL = mediaURL(ctx, r.d, m.PhotoFileID)
	return out
}
