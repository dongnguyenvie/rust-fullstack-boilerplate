package biz

import (
	"context"
	"time"

	"api/internal/enum"
	chatsport "api/module/chats/port"
	moderationport "api/module/moderation/port"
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

// MatchState is the push-relevant state of one match.
// TODO(BP-1.11): the match quiet rules go with the matches module.
type MatchState struct {
	// Found is false when there is no such match.
	Found bool
	// Active is false once the match ended.
	Active     bool
	UserLowID  string
	UserHighID string
	ExpiresAt  *time.Time
	// HasMessage reports a conversation of the match with a message (MAT-61).
	HasMessage bool
}

// Matches reads the state of a match.
type Matches interface {
	State(ctx context.Context, matchID string) (MatchState, error)
}

// Chats reads conversations, calls, presence and the unread total (chats).
type Chats interface {
	Conversation(ctx context.Context, conversationID string) (chatsport.Conversation, bool, error)
	IsViewing(ctx context.Context, userID, conversationID string) bool
	UnreadMessages(ctx context.Context, userID string) (int, error)
	CallRinging(ctx context.Context, callID string) (bool, error)
}

// Swipes reads the swipe of a pair (swipes).
type Swipes interface {
	Action(ctx context.Context, swiperID, targetID string) (string, bool, error)
}

// Verifications reads the decision of a verification request (moderation).
type Verifications interface {
	VerificationOutcome(ctx context.Context, id string) (moderationport.VerificationOutcome, bool, error)
}

// PushGate applies the quiet rules of notifications.md at send time (NTF-1), so a push that became
// pointless (blocked pair, ended match, conversation open, call no longer ringing, super like
// rewound, member hidden or banned) is dropped instead of sent. It reads the data other modules
// own through the providers; the recipient's preferences are read by DeliverPush.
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

	if j.Type == enum.NotificationTypeVerificationDecided {
		// NTF-27: about the member themself, so no block or pair rule applies; the request must
		// still be decided.
		v, found, err := g.d.Verifications.VerificationOutcome(ctx, j.VerificationRequestID)
		if err != nil || !found || v.UserID != j.RecipientID || !v.Decided {
			return none, false, err
		}
		return model.PushContext{RecipientLocale: recipient.Locale, Approved: v.Approved}, true, nil
	}

	blocked, err := g.d.Blocks.BlockedAmong(ctx, j.RecipientID, []string{j.ActorID})
	if err != nil || blocked[j.ActorID] {
		return none, false, err
	}
	if ok, err := g.stillValid(ctx, j); err != nil || !ok {
		return none, false, err
	}
	pc := model.PushContext{RecipientLocale: recipient.Locale}
	// DIS-42: a super like does not name the sender.
	if j.Type != enum.NotificationTypeSuperLike && actor.FirstName != nil {
		pc.ActorName = *actor.FirstName
	}
	return pc, true, nil
}

// stillValid is the per-type part of the quiet rules: the match, conversation, call or swipe the
// push is about must still be live.
func (g *PushGate) stillValid(ctx context.Context, j model.PushJob) (bool, error) {
	switch j.Type {
	case enum.NotificationTypeNewMatch:
		m, err := g.d.Matches.State(ctx, j.MatchID)
		return m.Found && m.Active, err
	case enum.NotificationTypeMatchExpiring:
		// MAT-65: still due at the queued time, and nobody has written yet.
		m, err := g.d.Matches.State(ctx, j.MatchID)
		if err != nil || !m.Found || !m.Active || m.ExpiresAt == nil || m.ExpiresAt.UnixMilli() != j.ExpiresAtMs {
			return false, err
		}
		return !m.HasMessage, nil
	case enum.NotificationTypeIncomingCall:
		return g.d.Chats.CallRinging(ctx, j.CallID)
	case enum.NotificationTypeNewMessage, enum.NotificationTypeMissedCall:
		c, ok, err := g.d.Chats.Conversation(ctx, j.ConversationID)
		if err != nil || !ok || c.ClosedAt != nil {
			return false, err
		}
		m, err := g.d.Matches.State(ctx, c.MatchID)
		if err != nil || !m.Found || !m.Active {
			return false, err
		}
		// NTF-2: the recipient has the conversation open.
		return !g.d.Chats.IsViewing(ctx, j.RecipientID, j.ConversationID), nil
	case enum.NotificationTypeSuperLike:
		// A rewound super like (DIS-50) is gone; one already sent is not recalled (DIS-54).
		action, ok, err := g.d.Swipes.Action(ctx, j.ActorID, j.RecipientID)
		return ok && enum.SwipeAction(action) == enum.SwipeActionSuperLike, err
	}
	return false, nil
}

// Badge is NTF-5: the total unread messages of the member; nil when unknown.
func (g *PushGate) Badge(ctx context.Context, userID string) *int {
	n, err := g.d.Chats.UnreadMessages(ctx, userID)
	if err != nil {
		return nil // the badge fails open: the push goes without one.
	}
	return &n
}
