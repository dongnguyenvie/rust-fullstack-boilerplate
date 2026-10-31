package biz

import (
	"context"
	"strings"
	"time"
	"unicode/utf8"

	"api/common/apperror"
	"api/common/ids"
	"api/common/reqctx"
	"api/component/ratelimit"
	"api/internal/enum"
	"api/module/moderation/model"
)

// SubmittedAppeal is the member's receipt (MOD-82).
type SubmittedAppeal struct {
	ID           string
	Status       enum.AppealStatus
	SanctionType enum.ModerationActionType
	CreatedAt    time.Time
}

// SubmitAppealStore is what filing an appeal needs from storage.
type SubmitAppealStore interface {
	ActionByID(ctx context.Context, id string) (*model.Action, error)
	AppealByAction(ctx context.Context, actionID string) (*model.Appeal, error)
	// CreateAppeal is false when the action already has an appeal.
	CreateAppeal(ctx context.Context, a *model.Appeal) (bool, error)
}

// SubmitAppeal files an appeal with the token of a refused sign-in, without a session (MOD-82).
// 5 submissions per IP per hour.
type SubmitAppeal struct {
	store SubmitAppealStore
	d     Deps
}

// NewSubmitAppeal returns the use case.
func NewSubmitAppeal(store SubmitAppealStore, d Deps) *SubmitAppeal {
	return &SubmitAppeal{store: store, d: d}
}

// Run files the appeal.
func (u *SubmitAppeal) Run(ctx context.Context, token, message, locale string) (SubmittedAppeal, error) {
	ip := reqctx.ClientFrom(ctx).IP
	res, err := u.d.Limiter.Allow(ctx, "appeal:"+ip, ratelimit.Rule{Limit: model.AppealRateMax, Window: model.AppealRateWindow})
	if err != nil {
		return SubmittedAppeal{}, err
	}
	if !res.Allowed {
		return SubmittedAppeal{}, apperror.RateLimited()
	}
	message = strings.TrimSpace(message)
	if n := utf8.RuneCountInString(message); n < model.AppealMessageMin || n > model.AppealMessageMax {
		return SubmittedAppeal{}, model.ErrMessageLength
	}
	action, err := u.eligible(ctx, token)
	if err != nil {
		return SubmittedAppeal{}, err
	}
	loc := string(enum.LocaleEn)
	if locale == string(enum.LocaleVi) {
		loc = locale
	}
	now := u.d.Clock.Now()
	a := model.Appeal{ID: ids.New(), UserID: action.UserID, ActionID: action.ID, SanctionType: string(action.Type), Message: message, Locale: loc,
		Status: enum.AppealStatusPending, CreatedAt: now, UpdatedAt: now}
	if ip != "" {
		a.IP = &ip
	}
	created, err := u.store.CreateAppeal(ctx, &a)
	if err != nil {
		return SubmittedAppeal{}, err
	}
	if !created {
		return SubmittedAppeal{}, model.ErrAlreadyAppealed
	}
	u.d.Log.InfoContext(ctx, "moderation: appeal submitted", "appealId", a.ID, "userId", a.UserID, "actionId", a.ActionID)
	return SubmittedAppeal{ID: a.ID, Status: a.Status, SanctionType: action.Type, CreatedAt: a.CreatedAt}, nil
}

// eligible burns the token and returns its sanction while it can still be appealed.
func (u *SubmitAppeal) eligible(ctx context.Context, token string) (*model.Action, error) {
	claim, err := redeemToken(ctx, u.d, strings.TrimSpace(token))
	if err != nil {
		return nil, err
	}
	if claim == nil {
		return nil, model.ErrAppealToken
	}
	action, err := u.store.ActionByID(ctx, claim.ActionID)
	if err != nil {
		return nil, err
	}
	if action == nil || action.UserID != claim.UserID {
		return nil, model.ErrAppealToken
	}
	if existing, err := u.store.AppealByAction(ctx, action.ID); err != nil {
		return nil, err
	} else if existing != nil {
		return nil, model.ErrAlreadyAppealed
	}
	applies, err := stillApplies(ctx, u.d, action.UserID, action.Type)
	if err != nil {
		return nil, err
	}
	if !applies || unappealable(*action) {
		return nil, model.ErrNotEligible
	}
	return action, nil
}
