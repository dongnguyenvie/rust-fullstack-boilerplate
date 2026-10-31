package biz

import (
	"context"

	"api/internal/enum"
	"api/module/moderation/model"
	safetyport "api/module/safety/port"
)

// DismissFlag closes one open flag; dismissing AUTO_HIDDEN also lifts the hide (MOD-39, SAF-22).
type DismissFlag struct {
	audit *Recorder
	d     Deps
}

// NewDismissFlag returns the use case.
func NewDismissFlag(_ Store, d Deps) *DismissFlag { return &DismissFlag{audit: NewRecorder(d), d: d} }

// Run dismisses the flag and returns it as the queue shows it.
func (u *DismissFlag) Run(ctx context.Context, actorID, id string) (FlagItem, error) {
	f, err := u.d.Flags.Flag(ctx, id)
	if err != nil {
		return FlagItem{}, err
	}
	if f == nil {
		return FlagItem{}, model.ErrNotFound
	}
	if f.ResolvedAt != nil {
		return FlagItem{}, model.ErrAlreadyResolved
	}
	if f.Type == enum.UserFlagTypeAutoHidden {
		liftAutoHide(ctx, u.d, f.UserID, "DISMISS")
	} else if err := u.d.Flags.ResolveFlag(ctx, f.ID, "DISMISS", u.d.Clock.Now()); err != nil {
		return FlagItem{}, err
	}
	var details *string
	if len(f.Details) > 0 {
		s := string(f.Details)
		details = &s
	}
	_ = u.audit.Record(ctx, model.AuditEntry{Actor: actorID, Action: model.AuditFlagDismiss, Entity: model.AuditEntityUserFlag, EntityID: f.ID, Target: f.UserID,
		Before: map[string]any{"type": f.Type, "details": details}, After: map[string]any{"resolution": "DISMISS"}})
	updated, err := u.d.Flags.Flag(ctx, id)
	if err != nil || updated == nil {
		return FlagItem{}, err
	}
	items, err := flagItems(ctx, u.d, []safetyport.ModerationFlag{*updated})
	if err != nil {
		return FlagItem{}, err
	}
	return items[0], nil
}
