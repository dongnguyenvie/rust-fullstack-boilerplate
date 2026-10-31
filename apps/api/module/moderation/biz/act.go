package biz

import (
	"context"
	"encoding/json"
	"strings"
	"time"

	"api/common/dbtx"
	"api/common/ids"
	"api/component/queue"
	"api/internal/enum"
	"api/module/moderation/model"
)

// ProfileFields blanks a profile text field or every prompt answer (the profiles port, MOD-19);
// with the ctx of the action it joins its transaction.
type ProfileFields interface {
	ClearField(ctx context.Context, userID string, field enum.ClearableField) (*string, error)
}

// ActStore is what an action needs from storage.
type ActStore interface {
	// InTx runs fn in one transaction (common/dbtx): every store call, and every call to another
	// module, made with the ctx fn receives joins it.
	InTx(ctx context.Context, fn func(ctx context.Context) error) error
	CreateAction(ctx context.Context, a *model.Action) error
	// InsertBanEntries writes rows; values already listed keep their original row (MOD-22).
	InsertBanEntries(ctx context.Context, rows []model.BanEntry) (int, error)
	// DeleteBanEntriesOfBans removes the entries the member's bans wrote, except reason
	// `underage` (MOD-18, MOD-22).
	DeleteBanEntriesOfBans(ctx context.Context, userID string) (int, error)
}

// ActInput is one sanction or content action (moderation.md Actions).
type ActInput struct {
	UserID string
	Type   enum.ModerationActionType
	Reason string
	Note   string
	// Days is the length of a suspension, 1..90.
	Days     int
	Field    enum.ClearableField
	ReportID string
}

// Within runs inside the transaction of an action once its row exists (a report resolution
// closes its reports with it, MOD-17; an overturn closes its appeal, MOD-86).
type Within func(ctx context.Context, a model.Action) error

var sanctioned = map[enum.MemberStatus]bool{enum.MemberStatusSuspended: true, enum.MemberStatusBanned: true, enum.MemberStatusHidden: true}

// Act takes one action on a member: warn, suspend, ban, restore or clear content (MOD-16..35).
// The action row, the ban list, the cleared field, the auto-hide, the status and the
// moderation.actionTaken event commit together (BP-5.2); the audit entry, session revocation,
// ended matches and the expiry job run after the commit (dbtx.AfterCommit).
type Act struct {
	store ActStore
	audit *Recorder
	d     Deps
}

// NewAct returns the use case.
func NewAct(store ActStore, d Deps) *Act { return &Act{store: store, audit: NewRecorder(d), d: d} }

// actResult is what the transaction of an action changed.
type actResult struct {
	next       *enum.MemberStatus
	nextUntil  *time.Time
	banAdded   int
	banRemoved int
	cleared    *string
}

// Run takes the action; within (nil for none) joins its transaction.
func (u *Act) Run(ctx context.Context, actorID string, in ActInput, within Within) (Action, error) {
	action, err := u.newAction(actorID, in)
	if err != nil {
		return Action{}, err
	}
	st, err := u.target(ctx, in)
	if err != nil {
		return Action{}, err
	}
	err = u.store.InTx(ctx, func(ctx context.Context) error {
		res, err := u.apply(ctx, action, st, within)
		if err != nil {
			return err
		}
		dbtx.AfterCommit(ctx, func(ctx context.Context) {
			_ = u.audit.Record(ctx, u.entry(actorID, action, st, res))
			u.afterCommit(ctx, action)
		})
		return nil
	})
	if err != nil {
		return Action{}, err
	}
	return actionOf(action), nil
}

// newAction checks the input (MOD-16) and builds the row.
func (u *Act) newAction(actorID string, in ActInput) (model.Action, error) {
	note, reason := strings.TrimSpace(in.Note), strings.TrimSpace(in.Reason)
	switch {
	case len(note) < model.NoteMin:
		return model.Action{}, model.ErrNoteRequired
	case reason == "":
		return model.Action{}, model.ErrReasonRequired
	case in.Type == enum.ModerationActionTypeSuspend && (in.Days < model.SuspendDaysMin || in.Days > model.SuspendDaysMax):
		return model.Action{}, model.ErrInvalidDuration
	case in.Type == enum.ModerationActionTypeClearContent && in.Field == "":
		return model.Action{}, model.ErrFieldRequired
	}
	now := u.d.Clock.Now()
	a := model.Action{ID: ids.New(), UserID: in.UserID, Type: in.Type, Reason: reason, Note: note, CreatedAt: now}
	if in.Type == enum.ModerationActionTypeClearContent {
		f := in.Field
		a.Field = &f
	}
	if actorID != "" {
		a.ActorID = &actorID
	}
	if in.ReportID != "" {
		a.ReportID = &in.ReportID
	}
	if in.Type == enum.ModerationActionTypeSuspend {
		until := now.Add(time.Duration(in.Days) * 24 * time.Hour)
		a.ExpiresAt = &until
	}
	return a, nil
}

// target is the member's account; a banned member cannot be suspended.
func (u *Act) target(ctx context.Context, in ActInput) (AccountState, error) {
	states, err := u.d.Accounts.States(ctx, []string{in.UserID})
	if err != nil {
		return AccountState{}, err
	}
	st := states[in.UserID]
	if !st.Exists {
		return AccountState{}, model.ErrNotFound
	}
	if in.Type == enum.ModerationActionTypeSuspend && st.Status == enum.MemberStatusBanned {
		return AccountState{}, model.ErrInvalidTarget
	}
	return st, nil
}

// apply writes the action inside the transaction ctx carries.
func (u *Act) apply(ctx context.Context, a model.Action, st AccountState, within Within) (actResult, error) {
	if err := u.store.CreateAction(ctx, &a); err != nil {
		return actResult{}, err
	}
	res, err := u.transition(ctx, a, st)
	if err != nil {
		return actResult{}, err
	}
	if a.Type != enum.ModerationActionTypeClearContent {
		if err := u.d.Flags.ResolveAutoHide(ctx, a.UserID, string(a.Type), a.CreatedAt); err != nil {
			return actResult{}, err
		}
	}
	if within != nil {
		if err := within(ctx, a); err != nil {
			return actResult{}, err
		}
	}
	if res.next != nil {
		if err := u.d.Accounts.SetStatus(ctx, a.UserID, *res.next, res.nextUntil); err != nil {
			return actResult{}, err
		}
	}
	return res, u.d.Events.Publish(ctx, model.TopicActionTaken, model.ActionTaken{ActionID: a.ID, UserID: a.UserID, Type: a.Type, Reason: a.Reason, ExpiresAt: a.ExpiresAt})
}

// transition is the status, ban-list and content change of each type.
func (u *Act) transition(ctx context.Context, a model.Action, st AccountState) (actResult, error) {
	var res actResult
	status := func(s enum.MemberStatus, until *time.Time) { res.next, res.nextUntil = &s, until }
	var err error
	switch a.Type {
	case enum.ModerationActionTypeSuspend:
		status(enum.MemberStatusSuspended, a.ExpiresAt)
	case enum.ModerationActionTypeBan:
		status(enum.MemberStatusBanned, nil)
		var rows []model.BanEntry
		if rows, err = banRows(ctx, u.d, a); err == nil {
			res.banAdded, err = u.store.InsertBanEntries(ctx, rows)
		}
	case enum.ModerationActionTypeRestore:
		if sanctioned[st.Status] {
			next := enum.MemberStatusOnboarding
			if st.OnboardingCompleted {
				next = enum.MemberStatusActive
			}
			status(next, nil)
		}
		res.banRemoved, err = u.store.DeleteBanEntriesOfBans(ctx, a.UserID)
	case enum.ModerationActionTypeWarn:
		// A moderator looked and only warned: an auto-hide ends with it.
		if st.Status == enum.MemberStatusHidden {
			status(enum.MemberStatusActive, st.SuspendedUntil)
		}
	case enum.ModerationActionTypeClearContent:
		res.cleared, err = u.d.Profiles.ClearField(ctx, a.UserID, *a.Field)
	}
	return res, err
}

// entry is the audit entry of the action: the state before and after, the ban-list changes and
// the cleared value (MOD-35).
func (u *Act) entry(actorID string, a model.Action, st AccountState, res actResult) model.AuditEntry {
	before := map[string]any{"status": st.Status, "suspendedUntil": st.SuspendedUntil}
	state := before
	if res.next != nil {
		state = map[string]any{"status": *res.next, "suspendedUntil": res.nextUntil}
	}
	if res.cleared != nil || a.Field != nil {
		before = map[string]any{"status": st.Status, "suspendedUntil": st.SuspendedUntil, "field": a.Field, "value": res.cleared}
	}
	after := map[string]any{"state": state, "actionId": a.ID, "reason": a.Reason, "note": a.Note, "reportId": a.ReportID,
		"banEntries": map[string]int{"added": res.banAdded, "removed": res.banRemoved}, "field": a.Field}
	return model.AuditEntry{Actor: actorID, Action: auditActions[a.Type], Entity: model.AuditEntityUser, EntityID: a.UserID, Before: before, After: after}
}

// afterCommit revokes sessions, ends matches of a ban and schedules the end of a suspension
// (moderation.actionTaken committed with the action); each step is best effort and logged.
func (u *Act) afterCommit(ctx context.Context, a model.Action) {
	if a.Type == enum.ModerationActionTypeSuspend || a.Type == enum.ModerationActionTypeBan {
		if err := u.d.Accounts.RevokeSessions(ctx, a.UserID); err != nil {
			u.d.Log.ErrorContext(ctx, "moderation: revoking sessions failed", "userId", a.UserID, "err", err)
		}
	}
	if a.Type == enum.ModerationActionTypeBan {
		if err := u.d.Accounts.EndMatches(ctx, a.UserID); err != nil {
			u.d.Log.ErrorContext(ctx, "moderation: ending matches failed", "userId", a.UserID, "err", err)
		}
	}
	if a.Type == enum.ModerationActionTypeSuspend && a.ExpiresAt != nil {
		raw, _ := json.Marshal(model.EndSuspensionJob{UserID: a.UserID, ActionID: a.ID})
		if _, err := u.d.Jobs.EnqueueIn(ctx, max(a.ExpiresAt.Sub(u.d.Clock.Now()), 0), model.JobEndSuspension, raw, queue.WithID("suspension-end:"+a.ID)); err != nil {
			u.d.Log.ErrorContext(ctx, "moderation: scheduling the end of a suspension failed", "userId", a.UserID, "err", err)
		}
	}
}
