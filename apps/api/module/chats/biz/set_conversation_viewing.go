package biz

import (
	"context"

	"api/module/chats/model"
)

// SetConversationViewing is NTF-2 / CHA-16: while the member has the conversation open, the
// client refreshes this every 30 s (the marker lives 60 s) and clears it on leaving;
// notifications then skip the push (IsViewing).
type SetConversationViewing struct {
	reader reader
	d      Deps
}

// NewSetConversationViewing returns the use case.
func NewSetConversationViewing(store ReaderStore, d Deps) *SetConversationViewing {
	return &SetConversationViewing{reader: newReader(store, d), d: d}
}

func viewingKey(userID, conversationID string) string {
	return "chats:viewing:" + userID + ":" + conversationID
}

// Run sets or clears the marker; setting it needs a reachable conversation.
func (u *SetConversationViewing) Run(ctx context.Context, userID, conversationID string, viewing bool) error {
	if viewing {
		if _, err := u.reader.access(ctx, userID, conversationID); err != nil {
			return err
		}
		if err := u.d.Cache.Set(ctx, viewingKey(userID, conversationID), []byte("1"), model.ViewingTTL); err != nil {
			u.d.Log.WarnContext(ctx, "chats: viewing presence unavailable", "err", err)
		}
		return nil
	}
	if err := u.d.Cache.Delete(ctx, viewingKey(userID, conversationID)); err != nil {
		u.d.Log.WarnContext(ctx, "chats: viewing presence unavailable", "err", err)
	}
	return nil
}
