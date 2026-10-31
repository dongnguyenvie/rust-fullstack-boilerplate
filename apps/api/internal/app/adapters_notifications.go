package app

import (
	"context"

	notificationsbiz "api/module/notifications/biz"
)

// notificationsNoMatches answers the push gate's match reads with none: the matches module is gone.
// TODO(BP-1.11): the match quiet rules and the Matches provider go out.
type notificationsNoMatches struct{}

func (notificationsNoMatches) State(context.Context, string) (notificationsbiz.MatchState, error) {
	return notificationsbiz.MatchState{}, nil
}

// notificationsNoSwipes answers the push gate's swipe reads with none: the swipes module is gone.
// TODO(BP-1.11): the super-like push and the Swipes provider go out.
type notificationsNoSwipes struct{}

func (notificationsNoSwipes) Action(context.Context, string, string) (string, bool, error) {
	return "", false, nil
}
