// Package storage implements the subscriptions module's persistence with GORM.
package storage

import (
	"context"
	"errors"
	"time"

	"github.com/jackc/pgx/v5/pgconn"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"

	"api/internal/enum"
	discoveryport "api/module/discovery/port"
	"api/module/subscriptions/biz"
	"api/module/subscriptions/model"
)

// Store implements biz.Store.
type Store struct{ db *gorm.DB }

var _ biz.Store = (*Store)(nil)

// New returns a store on db.
func New(db *gorm.DB) *Store { return &Store{db: db} }

// conn is the transaction ctx carries (discovery port.WithTx), or the pool.
func (s *Store) conn(ctx context.Context) *gorm.DB {
	if tx, ok := discoveryport.TxFrom(ctx); ok {
		return tx.WithContext(ctx)
	}
	return s.db.WithContext(ctx)
}

// dup maps a unique violation to biz.ErrDuplicate.
func dup(err error) error {
	var pg *pgconn.PgError
	if errors.Is(err, gorm.ErrDuplicatedKey) || (errors.As(err, &pg) && pg.Code == "23505") {
		return biz.ErrDuplicate
	}
	return err
}

// first returns nil, nil when no row matches.
func first[T any](q *gorm.DB) (*T, error) {
	var rows []T
	if err := q.Limit(1).Find(&rows).Error; err != nil || len(rows) == 0 {
		return nil, err
	}
	return &rows[0], nil
}

var current = []string{string(enum.EntitlementStatusActive), string(enum.EntitlementStatusGrace)}

// InTx implements biz.Store; inside a transaction it nests (savepoint).
func (s *Store) InTx(ctx context.Context, fn func(ctx context.Context) error) error {
	return s.conn(ctx).Transaction(func(tx *gorm.DB) error {
		return fn(discoveryport.WithTx(ctx, tx))
	})
}

// CurrentPlans implements biz.Store.
func (s *Store) CurrentPlans(ctx context.Context, userID string, now time.Time) ([]biz.PlanRow, error) {
	var rows []model.Entitlement
	err := s.conn(ctx).Select("plan", "expires_at").
		Where("user_id = ? AND status IN ? AND expires_at > ?", userID, current, now).Find(&rows).Error
	out := make([]biz.PlanRow, 0, len(rows))
	for _, r := range rows {
		out = append(out, biz.PlanRow{Plan: enum.SubscriptionTier(r.Plan), ExpiresAt: r.ExpiresAt})
	}
	return out, err
}

// CurrentEntitlement implements biz.Store.
func (s *Store) CurrentEntitlement(ctx context.Context, userID string, plan enum.SubscriptionTier, now time.Time) (*model.Entitlement, error) {
	q := s.conn(ctx).Where("user_id = ? AND status IN ? AND expires_at > ?", userID, current, now)
	if plan != "" {
		q = q.Where("plan = ?", string(plan))
	}
	return first[model.Entitlement](q.Order("expires_at DESC"))
}

// CreateEntitlement implements biz.Store.
func (s *Store) CreateEntitlement(ctx context.Context, e *model.Entitlement) error {
	return s.conn(ctx).Create(e).Error
}

// UpsertStoreEntitlement implements biz.Store.
func (s *Store) UpsertStoreEntitlement(ctx context.Context, e *model.Entitlement) error {
	return s.conn(ctx).Clauses(clause.OnConflict{
		Columns:   []clause.Column{{Name: "transaction_id"}},
		DoUpdates: clause.AssignmentColumns([]string{"plan", "expires_at", "status", "updated_at"}),
	}).Create(e).Error
}

// ExtendEntitlement implements biz.Store.
func (s *Store) ExtendEntitlement(ctx context.Context, id string, expiresAt, now time.Time) error {
	return s.conn(ctx).Model(&model.Entitlement{}).Where("id = ?", id).
		Updates(map[string]any{"expires_at": expiresAt, "updated_at": now}).Error
}

// RunningGrant implements biz.Store.
func (s *Store) RunningGrant(ctx context.Context, userID string, source enum.EntitlementSource, plan enum.SubscriptionTier, now time.Time) (*model.Entitlement, error) {
	return first[model.Entitlement](s.conn(ctx).
		Where("user_id = ? AND source = ? AND plan = ? AND status = ? AND expires_at > ?",
			userID, string(source), string(plan), string(enum.EntitlementStatusActive), now).
		Order("expires_at DESC"))
}

// DueEntitlements implements biz.Store.
func (s *Store) DueEntitlements(ctx context.Context, now time.Time, limit int) ([]model.Entitlement, error) {
	var rows []model.Entitlement
	err := s.conn(ctx).Where("status IN ? AND expires_at <= ?", current, now).Limit(limit).Find(&rows).Error
	return rows, err
}

// EndGrant implements biz.Store.
func (s *Store) EndGrant(ctx context.Context, id string, now time.Time) error {
	return s.conn(ctx).Model(&model.Entitlement{}).
		Where("id = ? AND status = ? AND expires_at <= ?", id, string(enum.EntitlementStatusActive), now).
		Updates(map[string]any{"status": string(enum.EntitlementStatusExpired), "updated_at": now}).Error
}

// TransactionByID implements biz.Store.
func (s *Store) TransactionByID(ctx context.Context, id string) (*model.StoreTransaction, error) {
	return first[model.StoreTransaction](s.conn(ctx).Where("id = ?", id))
}

// TransactionByOriginal implements biz.Store.
func (s *Store) TransactionByOriginal(ctx context.Context, store enum.SubscriptionStore, originalID string) (*model.StoreTransaction, error) {
	return first[model.StoreTransaction](s.conn(ctx).Where("store = ? AND original_transaction_id = ?", string(store), originalID))
}

// CreateTransaction implements biz.Store.
func (s *Store) CreateTransaction(ctx context.Context, t *model.StoreTransaction) error {
	return dup(s.conn(ctx).Create(t).Error)
}

// UpdateTransaction implements biz.Store.
func (s *Store) UpdateTransaction(ctx context.Context, t *model.StoreTransaction) error {
	return s.conn(ctx).Save(t).Error
}

// ExpireTransaction implements biz.Store.
func (s *Store) ExpireTransaction(ctx context.Context, id string, now time.Time) error {
	return s.InTx(ctx, func(ctx context.Context) error {
		err := s.conn(ctx).Model(&model.StoreTransaction{}).Where("id = ?", id).
			Updates(map[string]any{"status": string(enum.StoreTransactionStatusExpired), "updated_at": now}).Error
		if err != nil {
			return err
		}
		return s.conn(ctx).Model(&model.Entitlement{}).
			Where("transaction_id = ? AND status IN ? AND expires_at <= ?", id, current, now).
			Updates(map[string]any{"status": string(enum.EntitlementStatusExpired), "updated_at": now}).Error
	})
}

// EndTransaction implements biz.Store.
func (s *Store) EndTransaction(ctx context.Context, id string, now time.Time) error {
	return s.InTx(ctx, func(ctx context.Context) error {
		err := s.conn(ctx).Model(&model.StoreTransaction{}).Where("id = ?", id).
			Updates(map[string]any{"status": string(enum.StoreTransactionStatusExpired), "auto_renew": false, "updated_at": now}).Error
		if err != nil {
			return err
		}
		return s.conn(ctx).Model(&model.Entitlement{}).Where("transaction_id = ? AND status IN ?", id, current).
			Updates(map[string]any{"status": string(enum.EntitlementStatusExpired), "expires_at": now, "updated_at": now}).Error
	})
}

// LiveTransactions implements biz.Store.
func (s *Store) LiveTransactions(ctx context.Context, afterID string, limit int) ([]model.StoreTransaction, error) {
	var rows []model.StoreTransaction
	live := []string{
		string(enum.StoreTransactionStatusActive), string(enum.StoreTransactionStatusGrace), string(enum.StoreTransactionStatusOnHold),
	}
	q := s.conn(ctx).Where("status IN ?", live)
	if afterID != "" {
		q = q.Where("id > ?", afterID)
	}
	err := q.Order("id ASC").Limit(limit).Find(&rows).Error
	return rows, err
}

// Notification implements biz.Store.
func (s *Store) Notification(ctx context.Context, store enum.SubscriptionStore, notificationID string) (*model.StoreNotification, error) {
	return first[model.StoreNotification](s.conn(ctx).Where("store = ? AND notification_id = ?", string(store), notificationID))
}

// CreateNotification implements biz.Store.
func (s *Store) CreateNotification(ctx context.Context, n *model.StoreNotification) error {
	return dup(s.conn(ctx).Create(n).Error)
}

// MarkNotificationProcessed implements biz.Store.
func (s *Store) MarkNotificationProcessed(ctx context.Context, id string, now time.Time) error {
	return s.conn(ctx).Model(&model.StoreNotification{}).Where("id = ?", id).Update("processed_at", now).Error
}

// Balance implements biz.Store.
func (s *Store) Balance(ctx context.Context, userID string, kind enum.ConsumableKind) (int, error) {
	var sum int
	err := s.conn(ctx).Raw(`SELECT coalesce(sum(delta), 0)::int FROM balance_ledger_entries WHERE user_id = ? AND kind = ?`,
		userID, string(kind)).Scan(&sum).Error
	return sum, err
}

// Purchase implements biz.Store.
func (s *Store) Purchase(ctx context.Context, store enum.SubscriptionStore, transactionID string) (*model.BalanceLedgerEntry, error) {
	return first[model.BalanceLedgerEntry](s.conn(ctx).Where("reason = ? AND store = ? AND transaction_id = ?",
		string(enum.BalanceReasonPurchase), string(store), transactionID))
}

// InsertLedger implements biz.Store.
func (s *Store) InsertLedger(ctx context.Context, e *model.BalanceLedgerEntry) error {
	return dup(s.conn(ctx).Create(e).Error)
}

// LockBalance implements biz.Store.
func (s *Store) LockBalance(ctx context.Context, userID string, kind enum.ConsumableKind) error {
	return s.conn(ctx).Exec(`SELECT pg_advisory_xact_lock(hashtext(?))`, "balance:"+userID+":"+string(kind)).Error
}

// PromoByCode implements biz.Store.
func (s *Store) PromoByCode(ctx context.Context, code string) (*model.PromoCode, error) {
	return first[model.PromoCode](s.conn(ctx).Where("code = ?", code))
}

// TakePromo implements biz.Store.
func (s *Store) TakePromo(ctx context.Context, id string, now time.Time) (bool, error) {
	res := s.conn(ctx).Model(&model.PromoCode{}).
		Where("id = ? AND is_active AND (max_redemptions IS NULL OR redeemed_count < max_redemptions)", id).
		Updates(map[string]any{"redeemed_count": gorm.Expr("redeemed_count + 1"), "updated_at": now})
	return res.RowsAffected > 0, res.Error
}

// CreateRedemption implements biz.Store.
func (s *Store) CreateRedemption(ctx context.Context, r *model.PromoRedemption) error {
	return dup(s.conn(ctx).Create(r).Error)
}

// ListPromos implements biz.Store.
func (s *Store) ListPromos(ctx context.Context, limit int) ([]model.PromoCode, error) {
	var rows []model.PromoCode
	err := s.conn(ctx).Order("created_at DESC").Limit(limit).Find(&rows).Error
	return rows, err
}

// CreatePromo implements biz.Store.
func (s *Store) CreatePromo(ctx context.Context, p *model.PromoCode) error {
	return dup(s.conn(ctx).Create(p).Error)
}

// SetPromoActive implements biz.Store.
func (s *Store) SetPromoActive(ctx context.Context, id string, active bool, now time.Time) (*model.PromoCode, error) {
	res := s.conn(ctx).Model(&model.PromoCode{}).Where("id = ?", id).
		Updates(map[string]any{"is_active": active, "updated_at": now})
	if res.Error != nil || res.RowsAffected == 0 {
		return nil, res.Error
	}
	return first[model.PromoCode](s.conn(ctx).Where("id = ?", id))
}

// InviteCodeOf implements biz.Store.
func (s *Store) InviteCodeOf(ctx context.Context, userID string) (*model.InviteCode, error) {
	return first[model.InviteCode](s.conn(ctx).Where("user_id = ?", userID))
}

// InviteByCode implements biz.Store.
func (s *Store) InviteByCode(ctx context.Context, code string) (*model.InviteCode, error) {
	return first[model.InviteCode](s.conn(ctx).Where("code = ?", code))
}

// CreateInviteCode implements biz.Store.
func (s *Store) CreateInviteCode(ctx context.Context, c *model.InviteCode) error {
	return dup(s.conn(ctx).Create(c).Error)
}

// CountReferrals implements biz.Store.
func (s *Store) CountReferrals(ctx context.Context, inviterID string, status enum.ReferralStatus) (int, error) {
	var n int64
	err := s.conn(ctx).Model(&model.Referral{}).Where("inviter_id = ? AND status = ?", inviterID, string(status)).Count(&n).Error
	return int(n), err
}

// ReferralOf implements biz.Store.
func (s *Store) ReferralOf(ctx context.Context, inviteeID string) (*model.Referral, error) {
	return first[model.Referral](s.conn(ctx).Where("invitee_id = ?", inviteeID))
}

// CreateReferral implements biz.Store.
func (s *Store) CreateReferral(ctx context.Context, r *model.Referral) error {
	return dup(s.conn(ctx).Create(r).Error)
}

// PendingReferrals implements biz.Store.
func (s *Store) PendingReferrals(ctx context.Context, limit int) ([]model.Referral, error) {
	var rows []model.Referral
	err := s.conn(ctx).Where("status = ?", string(enum.ReferralStatusPending)).Order("created_at ASC").Limit(limit).Find(&rows).Error
	return rows, err
}

// ClaimReferral implements biz.Store.
func (s *Store) ClaimReferral(ctx context.Context, id string, now time.Time) (bool, error) {
	res := s.conn(ctx).Model(&model.Referral{}).Where("id = ? AND status = ?", id, string(enum.ReferralStatusPending)).
		Updates(map[string]any{"status": string(enum.ReferralStatusRewarded), "settled_at": now})
	return res.RowsAffected > 0, res.Error
}

// ReopenReferral implements biz.Store.
func (s *Store) ReopenReferral(ctx context.Context, id string) error {
	return s.conn(ctx).Model(&model.Referral{}).Where("id = ?", id).
		Updates(map[string]any{"status": string(enum.ReferralStatusPending), "settled_at": nil}).Error
}

// CloseReferral implements biz.Store.
func (s *Store) CloseReferral(ctx context.Context, id string, status enum.ReferralStatus, reason *string, now time.Time) error {
	return s.conn(ctx).Model(&model.Referral{}).Where("id = ?", id).
		Updates(map[string]any{"status": string(status), "reject_reason": reason, "settled_at": now}).Error
}

type accountRow struct {
	Status                string
	IsActive              bool
	DeletedAt             *time.Time
	CreatedAt             time.Time
	OnboardingCompletedAt *time.Time
}

// Account implements biz.Store.
func (s *Store) Account(ctx context.Context, userID string) (*biz.Account, error) {
	var rows []accountRow
	err := s.conn(ctx).Raw(`SELECT status, is_active, deleted_at, created_at, onboarding_completed_at FROM users WHERE id = ?`,
		userID).Scan(&rows).Error
	if err != nil || len(rows) == 0 {
		return nil, err
	}
	r := rows[0]
	return &biz.Account{
		Status: enum.MemberStatus(r.Status), IsActive: r.IsActive, Deleted: r.DeletedAt != nil, CreatedAt: r.CreatedAt,
		OnboardingCompletedAt: r.OnboardingCompletedAt,
	}, nil
}

// SharesDevice implements biz.Store.
func (s *Store) SharesDevice(ctx context.Context, a, b string) (bool, error) {
	var hit bool
	err := s.conn(ctx).Raw(`SELECT EXISTS (
		SELECT 1 FROM sessions x JOIN sessions y ON y.device_id = x.device_id WHERE x.user_id = ? AND y.user_id = ?)`, a, b).
		Scan(&hit).Error
	return hit, err
}

// Purge implements biz.Store.
func (s *Store) Purge(ctx context.Context, userID string) error {
	return s.InTx(ctx, func(ctx context.Context) error {
		db := s.conn(ctx)
		for _, q := range []*gorm.DB{
			db.Where("user_id = ?", userID).Delete(&model.Entitlement{}),
			db.Where("user_id = ?", userID).Delete(&model.StoreTransaction{}),
			db.Where("user_id = ?", userID).Delete(&model.BalanceLedgerEntry{}),
			db.Where("user_id = ?", userID).Delete(&model.InviteCode{}),
			db.Where("inviter_id = ? OR invitee_id = ?", userID, userID).Delete(&model.Referral{}),
			db.Where("user_id = ?", userID).Delete(&model.PromoRedemption{}),
		} {
			if q.Error != nil {
				return q.Error
			}
		}
		return nil
	})
}

// PaidUserIDs implements biz.Store.
func (s *Store) PaidUserIDs(ctx context.Context, tier enum.SubscriptionTier, now time.Time) ([]string, error) {
	q := s.conn(ctx).Model(&model.Entitlement{}).Distinct("user_id").Where("status IN ? AND expires_at > ?", current, now)
	if tier != "" {
		q = q.Where("plan = ?", string(tier))
	}
	ids := []string{}
	err := q.Pluck("user_id", &ids).Error
	return ids, err
}

// ActiveSubscriptions implements biz.Store.
func (s *Store) ActiveSubscriptions(ctx context.Context, dayEnd time.Time) ([]biz.PlanCount, error) {
	var rows []biz.PlanCount
	err := s.conn(ctx).Raw(`
		SELECT plan, count(*)::int AS value
		FROM (
			SELECT DISTINCT ON (e.user_id) e.user_id, e.plan
			FROM entitlements e
			WHERE e.status <> 'REVOKED' AND e.starts_at < ? AND e.expires_at >= ?
				AND NOT EXISTS (SELECT 1 FROM users d WHERE d.id = e.user_id AND d.is_demo)
			ORDER BY e.user_id, CASE e.plan WHEN 'PLATINUM' THEN 3 WHEN 'GOLD' THEN 2 WHEN 'PLUS' THEN 1 ELSE 0 END DESC
		) best
		GROUP BY plan`, dayEnd, dayEnd).Scan(&rows).Error
	return rows, err
}

// Revenue implements biz.Store: App Store price is in milliunits; Play's recurringPrice is
// units + nanos.
func (s *Store) Revenue(ctx context.Context, start, end time.Time) ([]biz.RevenueRow, error) {
	var rows []biz.RevenueRow
	err := s.conn(ctx).Raw(`
		SELECT store, currency, sum(amount)::float8 AS value, count(*)::int AS count
		FROM (
			SELECT t.store,
				CASE WHEN t.store = 'APP_STORE' THEN t.payload->'transaction'->>'currency'
					ELSE t.payload->'purchase'->'lineItems'->0->'autoRenewingPlan'->'recurringPrice'->>'currencyCode' END AS currency,
				CASE WHEN t.store = 'APP_STORE' THEN (t.payload->'transaction'->>'price')::numeric / 1000
					ELSE (t.payload->'purchase'->'lineItems'->0->'autoRenewingPlan'->'recurringPrice'->>'units')::numeric
						+ coalesce((t.payload->'purchase'->'lineItems'->0->'autoRenewingPlan'->'recurringPrice'->>'nanos')::numeric, 0) / 1000000000
				END AS amount
			FROM store_transactions t
			WHERE t.environment = 'PRODUCTION' AND t.status <> 'REVOKED'
				AND t.purchased_at >= ? AND t.purchased_at < ?
				AND NOT EXISTS (SELECT 1 FROM users d WHERE d.id = t.user_id AND d.is_demo)
		) priced
		GROUP BY store, currency, amount IS NULL`, start, end).Scan(&rows).Error
	return rows, err
}
