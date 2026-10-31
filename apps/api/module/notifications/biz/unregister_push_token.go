package biz

import "context"

// UnregisterPushTokenStore is what removing a token needs from storage.
type UnregisterPushTokenStore interface {
	DeleteToken(ctx context.Context, userID, token string) error
}

// UnregisterPushToken removes a token of the member.
type UnregisterPushToken struct{ store UnregisterPushTokenStore }

// NewUnregisterPushToken returns the use case.
func NewUnregisterPushToken(store UnregisterPushTokenStore, _ Deps) *UnregisterPushToken {
	return &UnregisterPushToken{store: store}
}

// Run removes the token.
func (u *UnregisterPushToken) Run(ctx context.Context, userID, token string) error {
	return u.store.DeleteToken(ctx, userID, token)
}
