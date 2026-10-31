package biz

import (
	"context"

	componentrealtime "api/component/realtime"
	"api/module/realtime/model"
)

// CloseSessions closes every socket of a member whose session ended (ENG-37, D6): sign-out,
// account deletion, ban and suspension. Hub.CloseUser broadcasts the close on pubsub, so every
// process closes its own sockets.
type CloseSessions struct{ d Deps }

// NewCloseSessions returns the use case.
func NewCloseSessions(d Deps) *CloseSessions { return &CloseSessions{d: d} }

// RunSession closes the sockets of one session of userID with the session-ended code.
func (u *CloseSessions) RunSession(ctx context.Context, userID, sessionID string) error {
	if sessionID == "" {
		return u.Run(ctx, userID)
	}
	if u.d.SessionCloser == nil || userID == "" {
		return nil
	}
	return u.d.SessionCloser.CloseSession(ctx, userID, sessionID, componentrealtime.CodeSessionEnded, model.SessionEndedReason)
}

// Run closes the sockets of userID with the session-ended code.
func (u *CloseSessions) Run(ctx context.Context, userID string) error {
	if u.d.Closer == nil || userID == "" {
		return nil
	}
	return u.d.Closer.CloseUser(ctx, userID, componentrealtime.CodeSessionEnded, model.SessionEndedReason)
}
