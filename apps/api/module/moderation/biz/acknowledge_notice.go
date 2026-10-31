package biz

import (
	"context"
	"time"
)

// AcknowledgeNoticeStore is what acknowledging a notice needs from storage.
type AcknowledgeNoticeStore interface {
	Acknowledge(ctx context.Context, userID, actionID string, at time.Time) error
}

// AcknowledgeNotice records the member's OK on a notice (MOD-37).
type AcknowledgeNotice struct {
	store AcknowledgeNoticeStore
	d     Deps
}

// NewAcknowledgeNotice returns the use case.
func NewAcknowledgeNotice(store AcknowledgeNoticeStore, d Deps) *AcknowledgeNotice {
	return &AcknowledgeNotice{store: store, d: d}
}

// Run acknowledges the member's own notice; anything else is left alone.
func (u *AcknowledgeNotice) Run(ctx context.Context, userID, actionID string) error {
	return u.store.Acknowledge(ctx, userID, actionID, u.d.Clock.Now())
}
