package biz

import (
	"context"
	"math"
	"time"

	"api/internal/enum"
	"api/module/chats/model"
)

// VideoProvider is a managed WebRTC SFU (CHA-104, module/chats/video); the API only names rooms
// and mints tokens, media never passes through it.
type VideoProvider interface {
	Name() string
	// CreateRoom is best effort (CHA-105).
	CreateRoom(ctx context.Context, room string)
	// Join is a short-lived token for one member and one room (CHA-105).
	Join(ctx context.Context, room, identity, displayName string) (CallJoin, error)
	// CloseRoom disconnects everyone; best effort (CHA-112, CHA-115).
	CloseRoom(ctx context.Context, room string)
}

// CallJoin is what a client needs to connect to the provider room (CHA-104, CHA-105).
type CallJoin struct {
	// Provider is livekit or stub (CHA-106).
	Provider string
	// URL is the provider server URL; nil for the stub.
	URL       *string
	Token     string
	Room      string
	ExpiresAt time.Time
}

// CallView is a call as one member sees it.
type CallView struct {
	ID             string
	ConversationID string
	CallerID       string
	CalleeID       string
	OtherUserID    string
	Status         enum.CallStatus
	EndReason      *enum.CallEndReason
	// Outgoing is true when the viewer is the caller.
	Outgoing   bool
	CreatedAt  time.Time
	AnsweredAt *time.Time
	EndedAt    *time.Time
	// DurationS is the talk time of an ENDED call that was answered.
	DurationS *int
	// Join is set only on startCall, answerCall and joinCall.
	Join *CallJoin
}

// CallChange is one call event to a member (CHA-118): Call is nil on SETTINGS_CHANGED and when
// the call is no longer visible; VideoCalls is set on SETTINGS_CHANGED.
type CallChange struct {
	Type           enum.CallEventType
	ConversationID string
	Call           *CallView
	VideoCalls     *VideoCallSettings
}

func talkTime(c model.CallSession, endedAt *time.Time) *int {
	if c.Status != enum.CallStatusEnded || c.AnsweredAt == nil || endedAt == nil {
		return nil
	}
	return ptr(max(0, int(math.Round(endedAt.Sub(*c.AnsweredAt).Seconds()))))
}

func callOf(c model.CallSession, viewerID string) CallView {
	return CallView{
		ID: c.ID, ConversationID: c.ConversationID, CallerID: c.CallerID, CalleeID: c.CalleeID, OtherUserID: c.Other(viewerID),
		Status: c.Status, EndReason: c.EndReason, Outgoing: c.CallerID == viewerID, CreatedAt: c.CreatedAt,
		AnsweredAt: c.AnsweredAt, EndedAt: c.EndedAt, DurationS: talkTime(c, c.EndedAt),
	}
}
