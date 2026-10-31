package biz

import (
	"context"
	"slices"
	"time"

	"api/common/ids"
	"api/internal/enum"
	"api/module/chats/model"
)

// CreateConversationStore is what opening a conversation needs from storage.
type CreateConversationStore interface {
	ReaderStore
	// InTx runs fn in a transaction (a savepoint inside one), so the conversation and its event
	// commit together.
	InTx(ctx context.Context, fn func(ctx context.Context) error) error
	// OpenForPair creates the pair's conversation with its two members and returns its id;
	// idempotent under concurrent calls: an existing conversation of the pair is kept, its id
	// returned and created is false.
	OpenForPair(ctx context.Context, conversationID, lowID, highID string, now time.Time) (id string, created bool, err error)
}

// CreateConversation is CHA-123..126 (POST /v1/conversations): the one conversation of the caller
// and another member, opened when the ConversationGate allows the pair, or returned when it exists.
type CreateConversation struct {
	store  CreateConversationStore
	reader reader
	d      Deps
}

// NewCreateConversation returns the use case.
func NewCreateConversation(store CreateConversationStore, d Deps) *CreateConversation {
	return &CreateConversation{store: store, reader: newReader(store, d), d: d}
}

// Run opens or returns the conversation of userID and memberID as userID sees it. Oneself is
// INVALID_TARGET; an unknown or not active member NOT_FOUND; a pair the gate refuses
// CHAT_NOT_ALLOWED, also when the pair already has a conversation (CHA-125).
func (u *CreateConversation) Run(ctx context.Context, userID, memberID string) (ConversationView, error) {
	if userID == memberID {
		return ConversationView{}, model.ErrInvalidTarget
	}
	if err := consumeConversation(ctx, u.d, userID); err != nil {
		return ConversationView{}, err
	}
	members, err := u.d.Members.ChatMembers(ctx, []string{userID, memberID})
	if err != nil {
		return ConversationView{}, err
	}
	me, ok := members[userID]
	if !ok || !slices.Contains(model.OpenStatuses, me.Status) || members[memberID].Status != enum.MemberStatusActive {
		return ConversationView{}, model.ErrNotFound
	}
	allowed, err := u.d.Gate.CanMessage(ctx, userID, memberID)
	if err != nil {
		return ConversationView{}, err
	}
	if !allowed {
		return ConversationView{}, model.ErrNotAllowed
	}
	low, high := orderedPair(userID, memberID)
	var id string
	err = u.store.InTx(ctx, func(ctx context.Context) error {
		var created bool
		var err error
		if id, created, err = u.store.OpenForPair(ctx, ids.New(), low, high, u.d.Clock.Now()); err != nil || !created {
			return err
		}
		return u.d.Events.Publish(ctx, model.TopicChatConversationOpened, model.ChatConversationOpenedEvent{
			ConversationID: id, OpenedBy: userID, MemberID: memberID,
		})
	})
	if err != nil {
		return ConversationView{}, err
	}
	row, err := u.store.Conversation(ctx, id)
	if err != nil {
		return ConversationView{}, err
	}
	// A closed conversation stays closed (CHA-25): the pair never regains it.
	if row == nil || row.Conversation.ClosedAt != nil {
		return ConversationView{}, model.ErrNotFound
	}
	out, err := u.reader.conversations(ctx, userID, []ConversationRow{*row})
	if err != nil {
		return ConversationView{}, err
	}
	if len(out) == 0 {
		return ConversationView{}, model.ErrNotFound
	}
	return out[0], nil
}

// orderedPair is the lower and the higher of two member ids, the key of a conversation.
func orderedPair(a, b string) (low, high string) {
	if a < b {
		return a, b
	}
	return b, a
}
