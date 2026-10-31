package biz

import (
	"context"

	"api/internal/enum"
	chatsport "api/module/chats/port"
	"api/module/notifications/model"
	usersport "api/module/users/port"
)

// Accounts reads the member accounts a push depends on (users).
type Accounts interface {
	Account(ctx context.Context, id string) (usersport.Account, bool, error)
}

// Blocks reports blocked pairs (safety).
type Blocks interface {
	BlockedAmong(ctx context.Context, viewerID string, userIDs []string) (map[string]bool, error)
}

// Chats reads conversations, presence and the unread total (chats).
type Chats interface {
	Conversation(ctx context.Context, conversationID string) (chatsport.Conversation, bool, error)
	IsViewing(ctx context.Context, userID, conversationID string) bool
	UnreadMessages(ctx context.Context, userID string) (int, error)
}

// PushGate applies the quiet rules of notifications.md at send time (NTF-1), so a push that became
// pointless (blocked pair, conversation closed or open, member hidden or banned) is dropped
// instead of sent. It reads the data other modules own through the providers; the recipient's
// preferences are read by DeliverPush.
type PushGate struct{ d Deps }

// NewPushGate returns the gate.
func NewPushGate(d Deps) *PushGate { return &PushGate{d: d} }

// pushable is quiet rule 3: hidden and paused members keep their chats, so their pushes still go out.
func pushable(a usersport.Account, ok bool) bool {
	if !ok || a.Purged {
		return false
	}
	switch enum.MemberStatus(a.Status) {
	case enum.MemberStatusActive, enum.MemberStatusPaused, enum.MemberStatusHidden:
		return true
	}
	return false
}

// Allow returns the context of the push, or false when it must be skipped.
func (g *PushGate) Allow(ctx context.Context, j model.PushJob) (model.PushContext, bool, error) {
	var none model.PushContext
	recipient, ok, err := g.d.Accounts.Account(ctx, j.RecipientID)
	if err != nil || !pushable(recipient, ok) {
		return none, false, err
	}
	actor := recipient
	if j.ActorID != j.RecipientID {
		if actor, ok, err = g.d.Accounts.Account(ctx, j.ActorID); err != nil || !pushable(actor, ok) {
			return none, false, err
		}
	}

	blocked, err := g.d.Blocks.BlockedAmong(ctx, j.RecipientID, []string{j.ActorID})
	if err != nil || blocked[j.ActorID] {
		return none, false, err
	}
	if ok, err := g.stillValid(ctx, j); err != nil || !ok {
		return none, false, err
	}
	pc := model.PushContext{RecipientLocale: recipient.Locale}
	if actor.FirstName != nil {
		pc.ActorName = *actor.FirstName
	}
	return pc, true, nil
}

// stillValid is the per-type part of the quiet rules: the conversation the push is about must
// still be open.
func (g *PushGate) stillValid(ctx context.Context, j model.PushJob) (bool, error) {
	if j.Type != enum.NotificationTypeNewMessage {
		return false, nil
	}
	c, ok, err := g.d.Chats.Conversation(ctx, j.ConversationID)
	if err != nil || !ok || c.ClosedAt != nil {
		return false, err
	}
	// NTF-2: the recipient has the conversation open.
	return !g.d.Chats.IsViewing(ctx, j.RecipientID, j.ConversationID), nil
}

// Badge is NTF-5: the total unread messages of the member; nil when unknown.
func (g *PushGate) Badge(ctx context.Context, userID string) *int {
	n, err := g.d.Chats.UnreadMessages(ctx, userID)
	if err != nil {
		return nil // the badge fails open: the push goes without one.
	}
	return &n
}
