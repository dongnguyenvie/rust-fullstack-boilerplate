package biz

import (
	"context"
	"crypto/rand"
	"errors"
	"math/big"
	"strings"
	"time"

	"api/common/ids"
	"api/internal/enum"
	"api/module/subscriptions/model"
)

// MyInvite is SUB-31: the member's code, link and how far the rewards are.
type MyInvite struct {
	Code          string `json:"code"`
	Link          string `json:"link"`
	RewardDays    int    `json:"rewardDays"`
	MaxRewards    int    `json:"maxRewards"`
	RewardedCount int    `json:"rewardedCount" doc:"Rewards earned so far (REWARDED referrals)"`
	PendingCount  int    `json:"pendingCount" doc:"Invitees who have not reached the active days yet"`
	CanApplyCode  bool   `json:"canApplyCode" doc:"SUB-32: this member can still enter someone else's code"`
	Invited       bool   `json:"invited" doc:"This member was invited by someone"`
}

const day = 24 * time.Hour

// badStatuses are members who cannot invite or be rewarded.
var badStatuses = map[enum.MemberStatus]bool{
	enum.MemberStatusSuspended: true, enum.MemberStatusBanned: true, enum.MemberStatusDeleted: true, enum.MemberStatusHidden: true,
}

func usable(a *Account) bool { return a != nil && !a.Deleted && a.IsActive && !badStatuses[a.Status] }

// Referrals is SUB-31..35: invite codes, applying them and the reward once the invitee stayed active.
type Referrals struct {
	store Store
	d     Deps
	ent   *Entitlements
}

// NewReferrals builds the service.
func NewReferrals(store Store, d Deps, ent *Entitlements) *Referrals {
	return &Referrals{store: store, d: d, ent: ent}
}

// MyInvite is SUB-31.
func (r *Referrals) MyInvite(ctx context.Context, userID string) (MyInvite, error) {
	code, err := r.codeOf(ctx, userID)
	if err != nil {
		return MyInvite{}, err
	}
	rewarded, err := r.store.CountReferrals(ctx, userID, enum.ReferralStatusRewarded)
	if err != nil {
		return MyInvite{}, err
	}
	pending, err := r.store.CountReferrals(ctx, userID, enum.ReferralStatusPending)
	if err != nil {
		return MyInvite{}, err
	}
	ref, err := r.store.ReferralOf(ctx, userID)
	if err != nil {
		return MyInvite{}, err
	}
	acc, err := r.store.Account(ctx, userID)
	if err != nil {
		return MyInvite{}, err
	}
	return MyInvite{
		Code: code, Link: strings.TrimRight(r.d.PublicWebURL, "/") + "/invite/" + code,
		RewardDays: model.InviteRewardDays, MaxRewards: model.InviteMaxRewards,
		RewardedCount: rewarded, PendingCount: pending,
		CanApplyCode: ref == nil && acc != nil && r.inWindow(acc.CreatedAt), Invited: ref != nil,
	}, nil
}

// ApplyCode is SUB-32, SUB-35.
func (r *Referrals) ApplyCode(ctx context.Context, userID, rawCode string) (MyInvite, error) {
	err := guardAttempts(ctx, r.d, userID, func() error { return r.applyOnce(ctx, userID, normaliseCode(rawCode)) })
	if err != nil {
		return MyInvite{}, err
	}
	return r.MyInvite(ctx, userID)
}

func (r *Referrals) applyOnce(ctx context.Context, userID, code string) error {
	invite, err := r.store.InviteByCode(ctx, code)
	if err != nil {
		return err
	}
	if invite == nil {
		return model.ErrInviteCodeInvalid
	}
	inviter, err := r.store.Account(ctx, invite.UserID)
	if err != nil {
		return err
	}
	if !usable(inviter) {
		return model.ErrInviteCodeInvalid
	}
	if invite.UserID == userID {
		return model.ErrInviteSelf
	}
	if ref, err := r.store.ReferralOf(ctx, userID); err != nil {
		return err
	} else if ref != nil {
		return model.ErrInviteAlreadyApplied
	}
	me, err := r.store.Account(ctx, userID)
	if err != nil {
		return err
	}
	if me == nil || !r.inWindow(me.CreatedAt) {
		return model.ErrInviteWindowClosed
	}
	if same, err := r.store.SharesDevice(ctx, invite.UserID, userID); err != nil {
		return err
	} else if same {
		return model.ErrInviteDeviceMatch
	}
	err = r.store.CreateReferral(ctx, &model.Referral{
		ID: ids.New(), InviterID: invite.UserID, InviteeID: userID, Status: string(enum.ReferralStatusPending), CreatedAt: r.d.Clock.Now(),
	})
	if errors.Is(err, ErrDuplicate) {
		return model.ErrInviteAlreadyApplied
	}
	return err
}

// SettleDue is SUB-33: settles pending referrals whose invitee has been active long enough.
func (r *Referrals) SettleDue(ctx context.Context) (int, error) {
	pending, err := r.store.PendingReferrals(ctx, model.SweepBatch)
	if err != nil {
		return 0, err
	}
	settled := 0
	for i := range pending {
		ok, err := r.settle(ctx, &pending[i])
		if err != nil {
			r.d.Log.WarnContext(ctx, "subscriptions: referral not settled", "referral", pending[i].ID, "err", err)
			continue
		}
		if ok {
			settled++
		}
	}
	return settled, nil
}

func (r *Referrals) settle(ctx context.Context, ref *model.Referral) (bool, error) {
	now := r.d.Clock.Now()
	invitee, err := r.store.Account(ctx, ref.InviteeID)
	if err != nil {
		return false, err
	}
	if !usable(invitee) {
		return r.close(ctx, ref.ID, enum.ReferralStatusRejected, "INVITEE_INACTIVE")
	}
	if invitee.OnboardingCompletedAt == nil {
		if now.Sub(ref.CreatedAt) > model.ReferralStaleDays*day {
			return r.close(ctx, ref.ID, enum.ReferralStatusRejected, "NOT_ONBOARDED")
		}
		return false, nil
	}
	if now.Sub(*invitee.OnboardingCompletedAt) < model.InviteQualifyDays*day {
		return false, nil
	}
	inviter, err := r.store.Account(ctx, ref.InviterID)
	if err != nil {
		return false, err
	}
	if !usable(inviter) {
		return r.close(ctx, ref.ID, enum.ReferralStatusRejected, "INVITER_INACTIVE")
	}
	if same, err := r.store.SharesDevice(ctx, ref.InviterID, ref.InviteeID); err != nil {
		return false, err
	} else if same {
		return r.close(ctx, ref.ID, enum.ReferralStatusRejected, "DEVICE_MATCH")
	}
	rewarded, err := r.store.CountReferrals(ctx, ref.InviterID, enum.ReferralStatusRewarded)
	if err != nil {
		return false, err
	}
	if rewarded >= model.InviteMaxRewards {
		return r.close(ctx, ref.ID, enum.ReferralStatusCapped, "")
	}
	// Claim first so a repeated run cannot reward twice, then grant.
	claimed, err := r.store.ClaimReferral(ctx, ref.ID, now)
	if err != nil || !claimed {
		return false, err
	}
	if err := r.ent.extendOrGrant(ctx, ref.InviterID, enum.SubscriptionTierPlus, model.InviteRewardDays, enum.EntitlementSourceReferral); err != nil {
		if rerr := r.store.ReopenReferral(ctx, ref.ID); rerr != nil {
			r.d.Log.WarnContext(ctx, "subscriptions: referral not reopened", "referral", ref.ID, "err", rerr)
		}
		return false, err
	}
	return true, nil
}

func (r *Referrals) close(ctx context.Context, id string, status enum.ReferralStatus, reason string) (bool, error) {
	var why *string
	if reason != "" {
		why = &reason
	}
	return true, r.store.CloseReferral(ctx, id, status, why, r.d.Clock.Now())
}

func (r *Referrals) inWindow(createdAt time.Time) bool {
	return r.d.Clock.Now().Sub(createdAt) <= model.InviteApplyWindowDays*day
}

// codeOf is the member's invite code, made on first use (SUB-31).
func (r *Referrals) codeOf(ctx context.Context, userID string) (string, error) {
	existing, err := r.store.InviteCodeOf(ctx, userID)
	if err != nil || existing != nil {
		if existing != nil {
			return existing.Code, nil
		}
		return "", err
	}
	for range 5 {
		code, err := randomCode()
		if err != nil {
			return "", err
		}
		err = r.store.CreateInviteCode(ctx, &model.InviteCode{ID: ids.New(), UserID: userID, Code: code, CreatedAt: r.d.Clock.Now()})
		if err == nil {
			return code, nil
		}
		if !errors.Is(err, ErrDuplicate) {
			return "", err
		}
		// Either another request made this member's code or the random code collided.
		if raced, err := r.store.InviteCodeOf(ctx, userID); err != nil {
			return "", err
		} else if raced != nil {
			return raced.Code, nil
		}
	}
	return "", errors.New("could not allocate an invite code")
}

func randomCode() (string, error) {
	var b strings.Builder
	n := big.NewInt(int64(len(model.InviteAlphabet)))
	for range model.InviteCodeLength {
		i, err := rand.Int(rand.Reader, n)
		if err != nil {
			return "", err
		}
		b.WriteByte(model.InviteAlphabet[i.Int64()])
	}
	return b.String(), nil
}
