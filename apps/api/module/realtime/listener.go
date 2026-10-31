package realtime

import (
	"context"

	"api/component/events"
	"api/component/queue"
	componentrealtime "api/component/realtime"
	authport "api/module/auth/port"
	moderationport "api/module/moderation/port"
	usersport "api/module/users/port"
)

// Lane is the queue lane of this module's listeners (ENG-476).
const Lane = "realtime"

// Moderation action types that end a session.
const (
	actionSuspend = "SUSPEND"
	actionBan     = "BAN"
)

const sessionEndedReason = "session ended"

// sessionEnded is the part of the auth, users and moderation events this module reads.
type sessionEnded struct {
	UserID string `json:"userId"`
	Type   string `json:"type"`
}

// listen registers the listeners that close the sockets of a member whose session ended (ENG-37,
// D6): sign-out (a device or everywhere), account deletion, ban and suspension. Each event runs
// once per deployment (ENG-474); Hub.CloseUser broadcasts the close on pubsub, so every process
// closes its own sockets. Single-device sign-outs close all of the member's sockets too: the other
// devices refresh their token and reconnect, and the per-ping token check (SetRecheck) closes a
// revoked session even if an event is late.
func (m *Module) listen(r queue.Registry) {
	events.Listen(r, Lane, authport.TopicSignedOut, m.closeSessions)
	events.Listen(r, Lane, authport.TopicSignedOutEverywhere, m.closeSessions)
	events.Listen(r, Lane, usersport.TopicDeleted, m.closeSessions)
	events.Listen(r, Lane, moderationport.TopicActionTaken, func(ctx context.Context, e sessionEnded) error {
		if e.Type != actionSuspend && e.Type != actionBan {
			return nil
		}
		return m.closeSessions(ctx, e)
	})
}

func (m *Module) closeSessions(ctx context.Context, e sessionEnded) error {
	if m.closer == nil || e.UserID == "" {
		return nil
	}
	return m.closer.CloseUser(ctx, e.UserID, componentrealtime.CodeSessionEnded, sessionEndedReason)
}
