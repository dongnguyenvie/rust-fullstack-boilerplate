package biz

import (
	"context"

	"api/internal/enum"
)

// RateFlags raises RATE_LIMITED for the hard caps other modules trip (SAF-38).
type RateFlags struct{ raise *RaiseFlag }

// NewRateFlags returns the use case.
func NewRateFlags(raise *RaiseFlag) *RateFlags { return &RateFlags{raise: raise} }

// CapReached raises RATE_LIMITED when a hard cap trips (SAF-38).
func (u *RateFlags) CapReached(ctx context.Context, userID, capName string) {
	u.raise.Quietly(ctx, userID, enum.UserFlagTypeRateLimited, enum.ModerationPriorityNormal, map[string]any{"cap": capName})
}

// SpamSuspected is CHA-32: chats reports a spamming member.
func (u *RateFlags) SpamSuspected(ctx context.Context, userID, conversationID string) {
	u.raise.Quietly(ctx, userID, enum.UserFlagTypeRateLimited, enum.ModerationPriorityNormal,
		map[string]any{"cap": "messages.spam", "conversationId": conversationID})
}
