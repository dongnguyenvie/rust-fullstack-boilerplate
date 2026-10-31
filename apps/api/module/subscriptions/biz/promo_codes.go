package biz

import (
	"context"
	"errors"
	"math"
	"strconv"
	"strings"
	"time"

	"api/common/apperror"
	"api/common/ids"
	"api/common/reqctx"
	"api/component/audit"
	"api/internal/enum"
	"api/module/subscriptions/model"
)

// guardAttempts is SUB-29: failed promo / invite code attempts are counted per member per hour
// so codes cannot be guessed. A refusal of this module counts; TOO_MANY_ATTEMPTS carries
// retryAfterSeconds.
func guardAttempts(ctx context.Context, d Deps, userID string, attempt func() error) error {
	now := d.Clock.Now()
	start := now.Truncate(model.CodeAttemptsWindow)
	end := start.Add(model.CodeAttemptsWindow)
	key := model.CodeAttemptsPrefix + userID + ":" + strconv.FormatInt(start.Unix(), 10)
	if raw, ok, err := d.Cache.Get(ctx, key); err == nil && ok {
		if n, _ := strconv.Atoi(string(raw)); n >= model.CodeAttemptsLimit {
			return model.ErrTooManyAttempts.WithExtra("retryAfterSeconds", int(math.Ceil(end.Sub(now).Seconds())))
		}
	}
	err := attempt()
	var ae *apperror.Error
	if err != nil && errors.As(err, &ae) && ae.Status < 500 {
		if _, ierr := d.Cache.Incr(ctx, key, end.Sub(now)); ierr != nil {
			d.Log.WarnContext(ctx, "subscriptions: code attempt not counted", "err", ierr)
		}
	}
	return err
}

func normaliseCode(code string) string { return strings.ToUpper(strings.TrimSpace(code)) }

// PromoCode is a server promo code as the console shows it.
type PromoCode struct {
	ID             string
	Code           string
	Plan           enum.SubscriptionTier
	DurationDays   int
	MaxRedemptions *int
	RedeemedCount  int
	ExpiresAt      *time.Time
	Active         bool
	Note           *string
	CreatedAt      time.Time
}

func toPromo(p *model.PromoCode) PromoCode {
	return PromoCode{
		ID: p.ID, Code: p.Code, Plan: enum.SubscriptionTier(p.Plan), DurationDays: p.DurationDays, MaxRedemptions: p.MaxRedemptions,
		RedeemedCount: p.RedeemedCount, ExpiresAt: p.ExpiresAt, Active: p.IsActive, Note: p.Note, CreatedAt: p.CreatedAt,
	}
}

// NewPromoCode is SUB-28: what an admin creates.
type NewPromoCode struct {
	Code           string
	Plan           enum.SubscriptionTier
	DurationDays   int
	MaxRedemptions *int
	ExpiresAt      *time.Time
	Note           *string
}

// PromoCodesStore is what the promo codes need from storage.
type PromoCodesStore interface {
	txStore
	PromoByCode(ctx context.Context, code string) (*model.PromoCode, error)
	// TakePromo counts one redemption if the code is active and below its maximum.
	TakePromo(ctx context.Context, id string, now time.Time) (bool, error)
	CreateRedemption(ctx context.Context, r *model.PromoRedemption) error
	ListPromos(ctx context.Context, limit int) ([]model.PromoCode, error)
	CreatePromo(ctx context.Context, p *model.PromoCode) error
	// SetPromoActive returns the updated code, or nil when there is none.
	SetPromoActive(ctx context.Context, id string, active bool, now time.Time) (*model.PromoCode, error)
}

// PromoCodes is SUB-28..30: server promo codes.
type PromoCodes struct {
	store PromoCodesStore
	d     Deps
	ent   *Entitlements
	audit audit.Writer
}

// NewPromoCodes builds the service.
func NewPromoCodes(store PromoCodesStore, d Deps, ent *Entitlements) *PromoCodes {
	return &PromoCodes{store: store, d: d, ent: ent, audit: d.Audit}
}

// Redeem is SUB-29; the caller then reads mySubscription.
func (p *PromoCodes) Redeem(ctx context.Context, userID, rawCode string) error {
	return guardAttempts(ctx, p.d, userID, func() error { return p.redeemOnce(ctx, userID, normaliseCode(rawCode)) })
}

func (p *PromoCodes) redeemOnce(ctx context.Context, userID, code string) error {
	now := p.d.Clock.Now()
	promo, err := p.store.PromoByCode(ctx, code)
	if err != nil {
		return err
	}
	if promo == nil || !promo.IsActive || (promo.ExpiresAt != nil && !promo.ExpiresAt.After(now)) ||
		(promo.MaxRedemptions != nil && promo.RedeemedCount >= *promo.MaxRedemptions) {
		return model.ErrPromoCodeInvalid
	}
	before, err := p.ent.PlanFromDatabase(ctx, userID)
	if err != nil {
		return err
	}
	err = p.store.InTx(ctx, func(ctx context.Context) error {
		// The conditional update keeps maxRedemptions exact under concurrent redemptions.
		taken, err := p.store.TakePromo(ctx, promo.ID, now)
		if err != nil {
			return err
		}
		if !taken {
			return model.ErrPromoCodeInvalid
		}
		entitlementID, err := p.ent.grant(ctx, userID, enum.SubscriptionTier(promo.Plan), promo.DurationDays, enum.EntitlementSourcePromo)
		if err != nil {
			return err
		}
		err = p.store.CreateRedemption(ctx, &model.PromoRedemption{
			ID: ids.New(), PromoCodeID: promo.ID, UserID: userID, EntitlementID: entitlementID, RedeemedAt: now, CreatedAt: now,
		})
		if err != nil {
			return err
		}
		return p.ent.afterChange(ctx, userID, before, nil, nil)
	})
	if errors.Is(err, ErrDuplicate) {
		return model.ErrPromoCodeAlreadyRedeemed
	}
	return err
}

// List is the newest codes for the console.
func (p *PromoCodes) List(ctx context.Context) ([]PromoCode, error) {
	rows, err := p.store.ListPromos(ctx, model.PromoListMax)
	if err != nil {
		return nil, err
	}
	out := make([]PromoCode, 0, len(rows))
	for i := range rows {
		out = append(out, toPromo(&rows[i]))
	}
	return out, nil
}

func (p *PromoCodes) audited(ctx context.Context, action, entityID string, after any) error {
	a, _ := reqctx.AdminFrom(ctx)
	c := reqctx.ClientFrom(ctx)
	return p.audit.Write(ctx, audit.Event{
		ID: ids.New(), ActorID: a.AdminID, Action: action, EntityType: model.AuditEntityPromoCode, EntityID: entityID,
		RequestID: reqctx.RequestID(ctx), AfterState: after, ActorIP: c.IP, UserAgent: c.UserAgent, CreatedAt: p.d.Clock.Now(),
	})
}

// Create is SUB-28: a new code, audited in the same transaction. A taken code is PROMO_CODE_INVALID.
func (p *PromoCodes) Create(ctx context.Context, in NewPromoCode) (PromoCode, error) {
	a, _ := reqctx.AdminFrom(ctx)
	now := p.d.Clock.Now()
	row := &model.PromoCode{
		ID: ids.New(), Code: normaliseCode(in.Code), Plan: string(in.Plan), DurationDays: in.DurationDays,
		MaxRedemptions: in.MaxRedemptions, ExpiresAt: in.ExpiresAt, IsActive: true, Note: in.Note, CreatedAt: now, UpdatedAt: now,
	}
	if a.AdminID != "" {
		row.CreatedByID = ptr(a.AdminID)
	}
	err := p.store.InTx(ctx, func(ctx context.Context) error {
		if err := p.store.CreatePromo(ctx, row); err != nil {
			return err
		}
		return p.audited(ctx, model.AuditActionPromoCodeCreate, row.ID, map[string]any{
			"code": row.Code, "plan": row.Plan, "durationDays": row.DurationDays, "maxRedemptions": row.MaxRedemptions,
		})
	})
	if errors.Is(err, ErrDuplicate) {
		return PromoCode{}, model.ErrPromoCodeInvalid
	}
	if err != nil {
		return PromoCode{}, err
	}
	return toPromo(row), nil
}

// SetActive turns a code on or off, audited.
func (p *PromoCodes) SetActive(ctx context.Context, id string, active bool) (PromoCode, error) {
	var row *model.PromoCode
	err := p.store.InTx(ctx, func(ctx context.Context) error {
		var err error
		if row, err = p.store.SetPromoActive(ctx, id, active, p.d.Clock.Now()); err != nil {
			return err
		}
		if row == nil {
			return model.ErrNotFound
		}
		return p.audited(ctx, model.AuditActionPromoCodeSetActive, id, map[string]any{"active": active})
	})
	if err != nil {
		return PromoCode{}, err
	}
	return toPromo(row), nil
}
