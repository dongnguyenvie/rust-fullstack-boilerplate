package biz

import (
	"context"
	"encoding/json"
	"strings"
	"time"

	"api/common/ids"
	"api/component/queue"
	"api/internal/enum"
	"api/module/moderation/model"
)

// Action is a moderation action as the console shows it.
type Action struct {
	ID             string                    `json:"id"`
	UserID         string                    `json:"userId"`
	Type           enum.ModerationActionType `json:"type" enum:"WARN,SUSPEND,BAN,RESTORE,CLEAR_CONTENT"`
	Field          *enum.ClearableField      `json:"field" enum:"BIO,JOB_TITLE,COMPANY,SCHOOL,PROMPTS"`
	Reason         string                    `json:"reason"`
	Note           string                    `json:"note"`
	ExpiresAt      *time.Time                `json:"expiresAt"`
	ActorID        *string                   `json:"actorId"`
	ReportID       *string                   `json:"reportId"`
	AcknowledgedAt *time.Time                `json:"acknowledgedAt"`
	CreatedAt      time.Time                 `json:"createdAt"`
}

func toAction(a model.Action) Action {
	return Action{ID: a.ID, UserID: a.UserID, Type: a.Type, Field: a.Field, Reason: a.Reason, Note: a.Note, ExpiresAt: a.ExpiresAt,
		ActorID: a.ActorID, ReportID: a.ReportID, AcknowledgedAt: a.AcknowledgedAt, CreatedAt: a.CreatedAt}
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

var sanctioned = map[enum.MemberStatus]bool{enum.MemberStatusSuspended: true, enum.MemberStatusBanned: true, enum.MemberStatusHidden: true}

// Act takes one action on a member. within runs in the same transaction after the action row
// exists (a report resolution closes its reports with it, MOD-17). The audit entry, session
// revocation, ended matches, expiry job and event follow the commit.
func (s *Service) Act(ctx context.Context, actorID string, in ActInput, within func(ctx context.Context, a model.Action) error) (Action, error) {
	note, reason := strings.TrimSpace(in.Note), strings.TrimSpace(in.Reason)
	if len(note) < model.NoteMin {
		return Action{}, model.ErrNoteRequired
	}
	if reason == "" {
		return Action{}, model.ErrReasonRequired
	}
	if in.Type == enum.ModerationActionTypeSuspend && (in.Days < model.SuspendDaysMin || in.Days > model.SuspendDaysMax) {
		return Action{}, model.ErrInvalidDuration
	}
	var field *enum.ClearableField
	if in.Type == enum.ModerationActionTypeClearContent {
		if in.Field == "" {
			return Action{}, model.ErrFieldRequired
		}
		f := in.Field
		field = &f
	}
	states, err := s.Accounts.States(ctx, []string{in.UserID})
	if err != nil {
		return Action{}, err
	}
	st := states[in.UserID]
	if !st.Exists {
		return Action{}, model.ErrNotFound
	}
	if in.Type == enum.ModerationActionTypeSuspend && st.Status == enum.MemberStatusBanned {
		return Action{}, model.ErrInvalidTarget
	}

	now := s.Clock.Now()
	action := model.Action{ID: ids.New(), UserID: in.UserID, Type: in.Type, Field: field, Reason: reason, Note: note, CreatedAt: now}
	if actorID != "" {
		action.ActorID = &actorID
	}
	if in.ReportID != "" {
		action.ReportID = &in.ReportID
	}
	if in.Type == enum.ModerationActionTypeSuspend {
		until := now.Add(time.Duration(in.Days) * 24 * time.Hour)
		action.ExpiresAt = &until
	}
	banAdded, banRemoved := 0, 0
	var cleared *string
	var next *enum.MemberStatus
	var nextUntil *time.Time
	err = s.Store.InTx(ctx, func(ctx context.Context) error {
		if err := s.Store.CreateAction(ctx, &action); err != nil {
			return err
		}
		switch in.Type {
		case enum.ModerationActionTypeSuspend:
			n := enum.MemberStatusSuspended
			next, nextUntil = &n, action.ExpiresAt
		case enum.ModerationActionTypeBan:
			n := enum.MemberStatusBanned
			next = &n
			rows, err := s.banRows(ctx, in.UserID, &action, action.ActorID)
			if err != nil {
				return err
			}
			if banAdded, err = s.Store.InsertBanEntries(ctx, rows); err != nil {
				return err
			}
		case enum.ModerationActionTypeRestore:
			if sanctioned[st.Status] {
				n := enum.MemberStatusOnboarding
				if st.OnboardingCompleted {
					n = enum.MemberStatusActive
				}
				next = &n
			}
			if banRemoved, err = s.Store.DeleteBanEntriesOfBans(ctx, in.UserID); err != nil {
				return err
			}
		case enum.ModerationActionTypeWarn:
			// A moderator looked and only warned: an auto-hide ends with it.
			if st.Status == enum.MemberStatusHidden {
				n := enum.MemberStatusActive
				next, nextUntil = &n, st.SuspendedUntil
			}
		case enum.ModerationActionTypeClearContent:
			if cleared, err = s.Profiles.ClearField(ctx, in.UserID, *field); err != nil {
				return err
			}
		}
		if in.Type != enum.ModerationActionTypeClearContent {
			if err := s.Store.ResolveAutoHide(ctx, in.UserID, string(in.Type), now); err != nil {
				return err
			}
		}
		if within != nil {
			if err := within(ctx, action); err != nil {
				return err
			}
		}
		if next != nil {
			if err := s.Accounts.SetStatus(ctx, in.UserID, *next, nextUntil); err != nil {
				return err
			}
		}
		return s.Events.Publish(ctx, model.TopicActionTaken, model.ActionTaken{ActionID: action.ID, UserID: action.UserID, Type: action.Type, Reason: action.Reason, ExpiresAt: action.ExpiresAt})
	})
	if err != nil {
		return Action{}, err
	}

	before := map[string]any{"status": st.Status, "suspendedUntil": st.SuspendedUntil}
	after := before
	if next != nil {
		after = map[string]any{"status": *next, "suspendedUntil": nextUntil}
	}
	if cleared != nil || field != nil {
		before = map[string]any{"status": st.Status, "suspendedUntil": st.SuspendedUntil, "field": field, "value": cleared}
	}
	after = map[string]any{"state": after, "actionId": action.ID, "reason": reason, "note": note, "reportId": action.ReportID,
		"banEntries": map[string]int{"added": banAdded, "removed": banRemoved}, "field": field}
	_ = s.record(ctx, auditEvent{Actor: actorID, Action: actionAudit[in.Type], Entity: entityUser, EntityID: in.UserID, Before: before, After: after})
	s.afterAction(ctx, action)
	return toAction(action), nil
}

// afterAction revokes sessions, ends matches of a ban and schedules the end of a suspension
// (moderation.actionTaken committed with the action); each step is best effort and logged.
func (s *Service) afterAction(ctx context.Context, a model.Action) {
	if a.Type == enum.ModerationActionTypeSuspend || a.Type == enum.ModerationActionTypeBan {
		if err := s.Accounts.RevokeSessions(ctx, a.UserID); err != nil {
			s.Log.ErrorContext(ctx, "moderation: revoking sessions failed", "userId", a.UserID, "err", err)
		}
	}
	if a.Type == enum.ModerationActionTypeBan {
		if err := s.Accounts.EndMatches(ctx, a.UserID); err != nil {
			s.Log.ErrorContext(ctx, "moderation: ending matches failed", "userId", a.UserID, "err", err)
		}
	}
	if a.Type == enum.ModerationActionTypeSuspend && a.ExpiresAt != nil {
		raw, _ := json.Marshal(suspensionEnd{UserID: a.UserID, ActionID: a.ID})
		if _, err := s.Jobs.EnqueueIn(ctx, max(a.ExpiresAt.Sub(s.Clock.Now()), 0), model.JobEndSuspension, raw, queue.WithID("suspension-end:"+a.ID)); err != nil {
			s.Log.ErrorContext(ctx, "moderation: scheduling the end of a suspension failed", "userId", a.UserID, "err", err)
		}
	}
}

type suspensionEnd struct {
	UserID   string `json:"userId"`
	ActionID string `json:"actionId"`
}

// ModerationActions is a member's action history, newest first, at most 100.
func (s *Service) ModerationActions(ctx context.Context, userID string) ([]Action, error) {
	rows, err := s.Store.ActionsOf(ctx, userID, 100)
	if err != nil {
		return nil, err
	}
	out := make([]Action, len(rows))
	for i, r := range rows {
		out[i] = toAction(r)
	}
	return out, nil
}

// Notice is a warning or cleared-content notice the member has not acknowledged (MOD-33).
type Notice struct {
	ID        string                    `json:"id"`
	Type      enum.ModerationActionType `json:"type" enum:"WARN,CLEAR_CONTENT"`
	Field     *enum.ClearableField      `json:"field" enum:"BIO,JOB_TITLE,COMPANY,SCHOOL,PROMPTS"`
	CreatedAt time.Time                 `json:"createdAt"`
}

// Notices lists the unacknowledged notices, oldest first; never the reason or note (MOD-16).
func (s *Service) Notices(ctx context.Context, userID string) ([]Notice, error) {
	rows, err := s.Store.Notices(ctx, userID)
	if err != nil {
		return nil, err
	}
	out := make([]Notice, len(rows))
	for i, r := range rows {
		out[i] = Notice{ID: r.ID, Type: r.Type, Field: r.Field, CreatedAt: r.CreatedAt}
	}
	return out, nil
}

// Acknowledge records the member's OK on a notice.
func (s *Service) Acknowledge(ctx context.Context, userID, actionID string) error {
	return s.Store.Acknowledge(ctx, userID, actionID, s.Clock.Now())
}

// EndSuspension ends a suspension at its time, matches intact (MOD-32). A later suspension or a
// restore makes an old job a no-op.
func (s *Service) EndSuspension(ctx context.Context, userID, actionID string) (bool, error) {
	states, err := s.Accounts.States(ctx, []string{userID})
	if err != nil {
		return false, err
	}
	st := states[userID]
	now := s.Clock.Now()
	if !st.Exists || st.Status != enum.MemberStatusSuspended || st.SuspendedUntil == nil || st.SuspendedUntil.After(now) {
		return false, nil
	}
	if actionID != "" {
		latest, err := s.Store.LatestSuspension(ctx, userID)
		if err != nil {
			return false, err
		}
		if latest != nil && latest.ID != actionID {
			return false, nil
		}
	}
	if err := s.Accounts.SetStatus(ctx, userID, enum.MemberStatusActive, nil); err != nil {
		return false, err
	}
	_ = s.record(ctx, auditEvent{Action: "user.restore", Entity: entityUser, EntityID: userID,
		Before: map[string]any{"status": enum.MemberStatusSuspended, "suspendedUntil": st.SuspendedUntil},
		After:  map[string]any{"status": enum.MemberStatusActive, "suspendedUntil": nil, "reason": "suspension_expired", "actionId": actionID}})
	return true, nil
}

// SweepSuspensions is the hourly backstop for lost expiry jobs.
func (s *Service) SweepSuspensions(ctx context.Context) error {
	list, err := s.Accounts.ExpiredSuspensions(ctx, s.Clock.Now(), 500)
	if err != nil {
		return err
	}
	for _, id := range list {
		if _, err := s.EndSuspension(ctx, id, ""); err != nil {
			s.Log.WarnContext(ctx, "moderation: ending a suspension failed", "userId", id, "err", err)
		}
	}
	return nil
}
