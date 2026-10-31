package biz

import (
	"context"
	"time"

	"api/internal/enum"
	"api/module/safety/model"
)

// AutoHideStore is what the auto-hide needs from storage.
type AutoHideStore interface {
	InTx(ctx context.Context, fn func(ctx context.Context) error) error
	// TrustedOpenReporters counts distinct reporters of open, trusted, not-dismissed reports since.
	TrustedOpenReporters(ctx context.Context, reportedID string, since time.Time) (int, error)
	RaiseOpenReportsToUrgent(ctx context.Context, reportedID string, at time.Time) error
	HasOpenFlag(ctx context.Context, userID string, typ enum.UserFlagType) (bool, error)
}

// AutoHide is SAF-16 (underage hides at once) and SAF-18 (3 distinct trusted reporters in 30
// days). Low-trust reports trigger neither (SAF-36).
type AutoHide struct {
	store AutoHideStore
	raise *RaiseFlag
	d     Deps
}

// NewAutoHide returns the use case.
func NewAutoHide(store AutoHideStore, raise *RaiseFlag, d Deps) *AutoHide {
	return &AutoHide{store: store, raise: raise, d: d}
}

// Run evaluates a filed report.
func (u *AutoHide) Run(ctx context.Context, r *model.Report, reason enum.ReportReason) error {
	if r.IsLowTrust {
		return nil
	}
	if reason == enum.ReportReasonUnderage {
		return u.hide(ctx, r.ReportedID, model.AutoHideUnderage)
	}
	n, err := u.store.TrustedOpenReporters(ctx, r.ReportedID, u.d.Clock.Now().Add(-model.Rules.AutoHideWindow))
	if err != nil {
		return err
	}
	if n >= model.Rules.AutoHideReporters {
		return u.hide(ctx, r.ReportedID, model.AutoHideReports)
	}
	return nil
}

// hide is SAF-20 / SAF-23 / SAF-37: ACTIVE -> HIDDEN (a paused member stays paused; the open flag
// keeps them out of the member directory), an urgent AUTO_HIDDEN flag and every open report raised.
func (u *AutoHide) hide(ctx context.Context, userID, reason string) error {
	return u.store.InTx(ctx, func(ctx context.Context) error {
		already, err := u.store.HasOpenFlag(ctx, userID, enum.UserFlagTypeAutoHidden)
		if err != nil {
			return err
		}
		if _, err := u.d.Members.TransitionStatus(ctx, userID, enum.MemberStatusActive, enum.MemberStatusHidden); err != nil {
			return err
		}
		if err := u.store.RaiseOpenReportsToUrgent(ctx, userID, u.d.Clock.Now()); err != nil {
			return err
		}
		if already {
			return nil
		}
		if _, err := u.raise.Run(ctx, userID, enum.UserFlagTypeAutoHidden, enum.ModerationPriorityUrgent, map[string]any{"reason": reason}); err != nil {
			return err
		}
		return u.d.Events.Publish(ctx, model.TopicAutoHidden, model.AutoHidden{UserID: userID, Reason: reason})
	})
}
