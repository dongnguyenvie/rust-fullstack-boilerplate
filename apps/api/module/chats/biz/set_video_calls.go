package biz

import (
	"context"

	"api/internal/enum"
	"api/module/chats/model"
)

// SetVideoCallsStore is what the video call switch needs from storage.
type SetVideoCallsStore interface {
	CallsStore
	// SetVideoCalls sets the member's switch.
	SetVideoCalls(ctx context.Context, conversationID, userID string, enabled bool) error
	// ActiveCallsOfConversation returns the active calls of a conversation.
	ActiveCallsOfConversation(ctx context.Context, conversationID string) ([]model.CallSession, error)
}

// SetVideoCalls is CHA-100..103: the member's video call switch in one conversation; turning it
// off ends an active call (LOCKED).
type SetVideoCalls struct {
	store SetVideoCallsStore
	calls calls
}

// NewSetVideoCalls returns the use case.
func NewSetVideoCalls(store SetVideoCallsStore, d Deps) *SetVideoCalls {
	return &SetVideoCalls{store: store, calls: newCalls(store, d)}
}

// Run sets the switch and tells both members.
func (u *SetVideoCalls) Run(ctx context.Context, userID, conversationID string, enabled bool) (VideoCallSettings, error) {
	a, err := u.calls.reader.access(ctx, userID, conversationID)
	if err != nil {
		return VideoCallSettings{}, err
	}
	if err := u.store.SetVideoCalls(ctx, conversationID, userID, enabled); err != nil {
		return VideoCallSettings{}, err
	}
	if !enabled {
		active, err := u.store.ActiveCallsOfConversation(ctx, conversationID)
		if err != nil {
			return VideoCallSettings{}, err
		}
		if err := u.calls.endAll(ctx, active, enum.CallEndReasonLocked); err != nil {
			return VideoCallSettings{}, err
		}
	}
	u.calls.announce(ctx, []string{userID, a.Other.UserID}, enum.CallEventTypeSettingsChanged, conversationID, nil)
	me := a.Me
	me.VideoCallsEnabled = enabled
	return videoCallSettings(me, a.Other), nil
}
