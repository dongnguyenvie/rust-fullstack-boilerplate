package app

import (
	"context"

	"api/internal/enum"
	chatsport "api/module/chats/port"
	matchesport "api/module/matches/port"
	moderationport "api/module/moderation/port"
	notificationsport "api/module/notifications/port"
	usersport "api/module/users/port"
)

// pushGate applies the quiet rules of notifications.md at send time (NTF-1) over the members
// (users), blocks (safety), matches, conversations, calls and presence (chats), swipes and
// verification requests (moderation). The recipient's preferences are read by notifications.
type pushGate struct {
	members usersport.Members
	blocks  interface {
		BlockedAmong(ctx context.Context, viewerID string, userIDs []string) (map[string]bool, error)
	}
	matches interface {
		State(ctx context.Context, matchID string) (matchesport.State, error)
	}
	chats  chatsport.Chats
	swipes interface {
		Action(ctx context.Context, swiperID, targetID string) (string, bool, error)
	}
	verifications interface {
		VerificationOutcome(ctx context.Context, id string) (moderationport.VerificationOutcome, bool, error)
	}
}

var _ notificationsport.PushGate = pushGate{}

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

// Allow implements notificationsport.PushGate.
func (g pushGate) Allow(ctx context.Context, j notificationsport.PushJob) (notificationsport.PushContext, bool, error) {
	var none notificationsport.PushContext
	recipient, ok, err := g.members.Account(ctx, j.RecipientID)
	if err != nil || !pushable(recipient, ok) {
		return none, false, err
	}
	actor := recipient
	if j.ActorID != j.RecipientID {
		if actor, ok, err = g.members.Account(ctx, j.ActorID); err != nil || !pushable(actor, ok) {
			return none, false, err
		}
	}

	if j.Type == enum.NotificationTypeVerificationDecided {
		// NTF-27: about the member themself, so no block or pair rule applies; the request must
		// still be decided.
		v, found, err := g.verifications.VerificationOutcome(ctx, j.VerificationRequestID)
		if err != nil || !found || v.UserID != j.RecipientID || !v.Decided {
			return none, false, err
		}
		return notificationsport.PushContext{RecipientLocale: recipient.Locale, Approved: v.Approved}, true, nil
	}

	blocked, err := g.blocks.BlockedAmong(ctx, j.RecipientID, []string{j.ActorID})
	if err != nil || blocked[j.ActorID] {
		return none, false, err
	}
	if ok, err := g.stillValid(ctx, j); err != nil || !ok {
		return none, false, err
	}
	pc := notificationsport.PushContext{RecipientLocale: recipient.Locale}
	// DIS-42: a super like does not name the sender.
	if j.Type != enum.NotificationTypeSuperLike && actor.FirstName != nil {
		pc.ActorName = *actor.FirstName
	}
	return pc, true, nil
}

// stillValid is the per-type part of the quiet rules: the match, conversation, call or swipe the
// push is about must still be live.
func (g pushGate) stillValid(ctx context.Context, j notificationsport.PushJob) (bool, error) {
	switch j.Type {
	case enum.NotificationTypeNewMatch:
		m, err := g.matches.State(ctx, j.MatchID)
		return m.Found && m.Active, err
	case enum.NotificationTypeMatchExpiring:
		// MAT-65: still due at the queued time, and nobody has written yet.
		m, err := g.matches.State(ctx, j.MatchID)
		if err != nil || !m.Found || !m.Active || m.ExpiresAt == nil || m.ExpiresAt.UnixMilli() != j.ExpiresAtMs {
			return false, err
		}
		return !m.HasMessage, nil
	case enum.NotificationTypeIncomingCall:
		return g.chats.CallRinging(ctx, j.CallID)
	case enum.NotificationTypeNewMessage, enum.NotificationTypeMissedCall:
		c, ok, err := g.chats.Conversation(ctx, j.ConversationID)
		if err != nil || !ok || c.ClosedAt != nil {
			return false, err
		}
		m, err := g.matches.State(ctx, c.MatchID)
		if err != nil || !m.Found || !m.Active {
			return false, err
		}
		// NTF-2: the recipient has the conversation open.
		return !g.chats.IsViewing(ctx, j.RecipientID, j.ConversationID), nil
	case enum.NotificationTypeSuperLike:
		// A rewound super like (DIS-50) is gone; one already sent is not recalled (DIS-54).
		action, ok, err := g.swipes.Action(ctx, j.ActorID, j.RecipientID)
		return ok && enum.SwipeAction(action) == enum.SwipeActionSuperLike, err
	}
	return false, nil
}

// Badge implements notificationsport.PushGate: NTF-5, the total unread messages; nil when unknown.
func (g pushGate) Badge(ctx context.Context, userID string) (*int, error) {
	n, err := g.chats.UnreadMessages(ctx, userID)
	if err != nil {
		return nil, nil //nolint:nilerr // the badge fails open: the push goes without one.
	}
	return &n, nil
}
