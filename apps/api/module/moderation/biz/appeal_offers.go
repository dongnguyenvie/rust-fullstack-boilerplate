package biz

import (
	"context"

	"api/internal/enum"
	"api/module/moderation/model"
)

// AppealOffer is what a refused sign-in says about appealing (MOD-81).
type AppealOffer struct {
	Status         enum.AppealStatus
	ReasonCategory *string
	// Token is set only when Status is NONE: random, single-use, 30 minutes.
	Token *string
}

func unavailable(reason *string) AppealOffer {
	return AppealOffer{Status: enum.AppealStatusUnavailable, ReasonCategory: reason}
}

// AppealOffersStore is what the appeal offer needs from storage.
type AppealOffersStore interface {
	FindBanStore
	EndSuspensionStore
	ActionByID(ctx context.Context, id string) (*model.Action, error)
	AppealByAction(ctx context.Context, actionID string) (*model.Appeal, error)
}

// AppealOffers are the appeal offers of a refused sign-in, for auth (MOD-80, MOD-81).
type AppealOffers struct {
	store   AppealOffersStore
	findBan *FindBan
	d       Deps
}

// NewAppealOffers returns the use case.
func NewAppealOffers(store AppealOffersStore, d Deps) *AppealOffers {
	return &AppealOffers{store: store, findBan: NewFindBan(store, d), d: d}
}

// ForUser is the offer of the member's current sanction.
func (u *AppealOffers) ForUser(ctx context.Context, userID string) (AppealOffer, error) {
	states, err := u.d.Accounts.States(ctx, []string{userID})
	if err != nil {
		return AppealOffer{}, err
	}
	var typ enum.ModerationActionType
	switch states[userID].Status {
	case enum.MemberStatusBanned:
		typ = enum.ModerationActionTypeBan
	case enum.MemberStatusSuspended:
		typ = enum.ModerationActionTypeSuspend
	default:
		return unavailable(nil), nil
	}
	a, err := u.store.LatestAction(ctx, userID, typ)
	if err != nil {
		return AppealOffer{}, err
	}
	return u.offerFor(ctx, a)
}

// ForBan is the offer of a ban-list hit; a hand-added entry has nothing to appeal.
func (u *AppealOffers) ForBan(ctx context.Context, q BanQuery) (AppealOffer, error) {
	hit, err := u.findBan.Run(ctx, q)
	if err != nil {
		return AppealOffer{}, err
	}
	if hit == nil || hit.ActionID == nil {
		var reason *string
		if hit != nil {
			reason = &hit.Reason
		}
		return unavailable(reason), nil
	}
	a, err := u.store.ActionByID(ctx, *hit.ActionID)
	if err != nil {
		return AppealOffer{}, err
	}
	return u.offerFor(ctx, a)
}

func (u *AppealOffers) offerFor(ctx context.Context, a *model.Action) (AppealOffer, error) {
	if a == nil {
		return unavailable(nil), nil
	}
	reason := a.Reason
	appeal, err := u.store.AppealByAction(ctx, a.ID)
	if err != nil {
		return AppealOffer{}, err
	}
	if appeal != nil {
		return AppealOffer{Status: appeal.Status, ReasonCategory: &reason}, nil
	}
	if unappealable(*a) {
		return unavailable(&reason), nil
	}
	return AppealOffer{Status: enum.AppealStatusNone, ReasonCategory: &reason, Token: issueToken(ctx, u.d, appealClaim{UserID: a.UserID, ActionID: a.ID})}, nil
}
