package realtime

import (
	"context"

	"api/component/events"
	"api/component/queue"
	authport "api/module/auth/port"
	moderationport "api/module/moderation/port"
	"api/module/realtime/model"
	usersport "api/module/users/port"
)

// listen registers the listeners that close the sockets of a member whose session ended (ENG-37,
// D6): sign-out (a device or everywhere), account deletion, ban and suspension. Each event runs
// once per deployment (ENG-474). Single-device sign-outs close all of the member's sockets too:
// the other devices refresh their token and reconnect, and the per-ping token check (SetRecheck)
// closes a revoked session even if an event is late.
func (m *Module) listen(r queue.Registry) {
	events.Listen(r, model.Lane, authport.TopicSignedOut, m.closeSessions)
	events.Listen(r, model.Lane, authport.TopicSignedOutEverywhere, m.closeSessions)
	events.Listen(r, model.Lane, usersport.TopicDeleted, m.closeSessions)
	events.Listen(r, model.Lane, moderationport.TopicActionTaken, func(ctx context.Context, e model.SessionEnded) error {
		if e.Type != model.ActionSuspend && e.Type != model.ActionBan {
			return nil
		}
		return m.closeSessions(ctx, e)
	})
}

func (m *Module) closeSessions(ctx context.Context, e model.SessionEnded) error {
	return m.close.Run(ctx, e.UserID)
}
