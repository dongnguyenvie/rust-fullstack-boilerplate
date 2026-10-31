package biz

import (
	"context"
	"time"

	"api/module/matches/model"
)

// PortStore is the reads behind the matches port (safety, the notifications push gate).
type PortStore interface {
	Find(ctx context.Context, id string) (*model.Match, error)
	// HasMessage reports a conversation of the match with a message.
	HasMessage(ctx context.Context, matchID string) (bool, error)
	// EndedSince lists the member's matches that ended after since, newest end first.
	EndedSince(ctx context.Context, userID string, since time.Time, limit int) ([]model.Match, error)
}
