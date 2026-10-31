package biz_test

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log/slog"
	"sync"
	"testing"
	"time"

	"api/common/apperror"
	"api/common/clock"
	"api/common/ids"
	"api/component/audit/memory"
	cachemem "api/component/cache/memory"
	eventsmem "api/component/events/memory"
	"api/component/observability"
	"api/component/storeverify"
	"api/internal/enum"
	"api/module/subscriptions/biz"
	"api/module/subscriptions/model"
	usersport "api/module/users/port"
)

// fakeStore implements only what these tests reach; any other call panics on the nil embed.
type fakeStore struct {
	biz.Store
	mu       sync.Mutex
	ents     []*model.Entitlement
	txs      []*model.StoreTransaction
	notifs   map[string]*model.StoreNotification
	promos   map[string]*model.PromoCode
	redeemed map[string]bool
	created  int
}

func newStore() *fakeStore {
	return &fakeStore{notifs: map[string]*model.StoreNotification{}, promos: map[string]*model.PromoCode{}, redeemed: map[string]bool{}}
}

func (f *fakeStore) InTx(ctx context.Context, fn func(context.Context) error) error { return fn(ctx) }

func (f *fakeStore) CurrentPlans(_ context.Context, uid string, now time.Time) ([]biz.PlanRow, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	var out []biz.PlanRow
	for _, e := range f.ents {
		if e.UserID == uid && (e.Status == "ACTIVE" || e.Status == "GRACE") && !e.StartsAt.After(now) && e.ExpiresAt.After(now) {
			out = append(out, biz.PlanRow{Plan: enum.SubscriptionTier(e.Plan), ExpiresAt: e.ExpiresAt})
		}
	}
	return out, nil
}
func (f *fakeStore) CreateEntitlement(_ context.Context, e *model.Entitlement) error {
	f.mu.Lock()
	defer f.mu.Unlock()
	c := *e
	f.ents = append(f.ents, &c)
	return nil
}
func (f *fakeStore) UpsertStoreEntitlement(_ context.Context, e *model.Entitlement) error {
	f.mu.Lock()
	defer f.mu.Unlock()
	for _, x := range f.ents {
		if x.TransactionID != nil && e.TransactionID != nil && *x.TransactionID == *e.TransactionID {
			x.Plan, x.ExpiresAt, x.Status = e.Plan, e.ExpiresAt, e.Status
			return nil
		}
	}
	c := *e
	f.ents = append(f.ents, &c)
	return nil
}
func (f *fakeStore) TransactionByOriginal(_ context.Context, _ enum.SubscriptionStore, orig string) (*model.StoreTransaction, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	for _, t := range f.txs {
		if t.OriginalTransactionID == orig {
			c := *t
			return &c, nil
		}
	}
	return nil, nil
}
func (f *fakeStore) CreateTransaction(_ context.Context, t *model.StoreTransaction) error {
	f.mu.Lock()
	defer f.mu.Unlock()
	c := *t
	f.txs = append(f.txs, &c)
	return nil
}
func (f *fakeStore) UpdateTransaction(_ context.Context, t *model.StoreTransaction) error {
	f.mu.Lock()
	defer f.mu.Unlock()
	for i, x := range f.txs {
		if x.ID == t.ID {
			c := *t
			f.txs[i] = &c
		}
	}
	return nil
}
func (f *fakeStore) Notification(_ context.Context, _ enum.SubscriptionStore, id string) (*model.StoreNotification, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	if n := f.notifs[id]; n != nil {
		c := *n
		return &c, nil
	}
	return nil, nil
}
func (f *fakeStore) CreateNotification(_ context.Context, n *model.StoreNotification) error {
	f.mu.Lock()
	defer f.mu.Unlock()
	if _, ok := f.notifs[n.NotificationID]; ok {
		return biz.ErrDuplicate
	}
	c := *n
	f.notifs[n.NotificationID] = &c
	f.created++
	return nil
}
func (f *fakeStore) MarkNotificationProcessed(_ context.Context, id string, now time.Time) error {
	f.mu.Lock()
	defer f.mu.Unlock()
	for _, n := range f.notifs {
		if n.ID == id {
			n.ProcessedAt = &now
		}
	}
	return nil
}

// fakeAccounts answers every member as an existing account.
type fakeAccounts struct{}

func (fakeAccounts) Account(context.Context, string) (*usersport.SubscriptionAccount, error) {
	return &usersport.SubscriptionAccount{}, nil
}

func (f *fakeStore) PromoByCode(_ context.Context, code string) (*model.PromoCode, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	if p := f.promos[code]; p != nil {
		c := *p
		return &c, nil
	}
	return nil, nil
}
func (f *fakeStore) TakePromo(_ context.Context, id string, _ time.Time) (bool, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	for _, p := range f.promos {
		if p.ID == id {
			if !p.IsActive || (p.MaxRedemptions != nil && p.RedeemedCount >= *p.MaxRedemptions) {
				return false, nil
			}
			p.RedeemedCount++
			return true, nil
		}
	}
	return false, nil
}
func (f *fakeStore) CreateRedemption(_ context.Context, r *model.PromoRedemption) error {
	f.mu.Lock()
	defer f.mu.Unlock()
	k := r.PromoCodeID + r.UserID
	if f.redeemed[k] {
		return biz.ErrDuplicate
	}
	f.redeemed[k] = true
	return nil
}
func (f *fakeStore) CurrentEntitlement(_ context.Context, uid string, plan enum.SubscriptionTier, now time.Time) (*model.Entitlement, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	for _, e := range f.ents {
		if e.UserID == uid && e.Plan == string(plan) && e.ExpiresAt.After(now) {
			c := *e
			return &c, nil
		}
	}
	return nil, nil
}

type fakeApple struct {
	storeverify.AppStore
	notif storeverify.AppNotification
	err   error
}

func (a *fakeApple) VerifyNotification(context.Context, string) (storeverify.AppNotification, error) {
	return a.notif, a.err
}

type rig struct {
	st    *fakeStore
	clk   *clock.Fixed
	ent   *biz.Entitlements
	subs  *biz.Subscriptions
	promo *biz.PromoCodes
	apple *fakeApple
}

func newRig() *rig {
	st := newStore()
	clk := clock.NewFixed(time.Date(2026, 10, 31, 12, 0, 0, 0, time.UTC))
	apple := &fakeApple{}
	d := biz.Deps{Clock: clk, Log: slog.New(slog.NewTextHandler(io.Discard, nil)), Cache: cachemem.New(time.Minute), Events: eventsmem.New(nil),
		Analytics: observability.NoopAnalytics{}, Stores: storeverify.Stores{AppStore: apple}, Audit: memory.New(), Accounts: fakeAccounts{}}
	ent := biz.NewEntitlements(st, d)
	cons := biz.NewConsumables(st, d)
	return &rig{st: st, clk: clk, ent: ent, apple: apple, subs: biz.NewSubscriptions(st, d, ent, cons), promo: biz.NewPromoCodes(st, d, ent)}
}

func (r *rig) grant(uid, plan string, from, to time.Time, status string) {
	r.st.ents = append(r.st.ents, &model.Entitlement{ID: ids.New(), UserID: uid, Plan: plan, Source: "STORE", StartsAt: from, ExpiresAt: to, Status: status})
}

func code(err error) string {
	var ae *apperror.Error
	if errors.As(err, &ae) {
		return ae.Code
	}
	return ""
}

func TestPlanIsHighestCurrentAndFreeWhenNone(t *testing.T) {
	r := newRig()
	ctx := t.Context()
	now := r.clk.Now()
	if p, _ := r.ent.PlanOf(ctx, "u"); p != enum.SubscriptionTierFree {
		t.Fatalf("no rows: %s", p)
	}
	r.ent.Invalidate(ctx, "u")
	r.grant("u", "PLUS", now.Add(-time.Hour), now.Add(48*time.Hour), "ACTIVE")
	r.grant("u", "PLATINUM", now.Add(-time.Hour), now.Add(48*time.Hour), "GRACE")
	r.grant("u", "GOLD", now.Add(-time.Hour), now.Add(48*time.Hour), "ACTIVE")
	r.grant("u", "PLATINUM", now.Add(-time.Hour), now.Add(48*time.Hour), "REVOKED") // ignored
	r.ent.Invalidate(ctx, "u")
	if p, _ := r.ent.PlanOf(ctx, "u"); p != enum.SubscriptionTierPlatinum {
		t.Fatalf("highest plan: %s", p)
	}
	// SUB-5: Platinum includes everything of Gold and Plus
	for _, f := range enum.PaidFeatureValues {
		if model.HasFeature(enum.SubscriptionTierGold, f) && !model.HasFeature(enum.SubscriptionTierPlatinum, f) {
			t.Errorf("platinum lacks %s", f)
		}
		if model.HasFeature(enum.SubscriptionTierPlus, f) && !model.HasFeature(enum.SubscriptionTierGold, f) {
			t.Errorf("gold lacks %s", f)
		}
	}
}

func TestEntitlementExpiryDropsCachedPlan(t *testing.T) {
	r := newRig()
	ctx := t.Context()
	now := r.clk.Now()
	r.grant("u", "GOLD", now.Add(-time.Hour), now.Add(10*time.Minute), "ACTIVE")
	if p, _ := r.ent.PlanOf(ctx, "u"); p != enum.SubscriptionTierGold {
		t.Fatalf("%s", p)
	}
	if ok, _ := r.ent.Has(ctx, "u", enum.PaidFeatureRewind); !ok {
		t.Fatal("gold must rewind")
	}
	// the cached answer is not served past the soonest end
	r.clk.Advance(11 * time.Minute)
	if p, _ := r.ent.PlanOf(ctx, "u"); p != enum.SubscriptionTierFree {
		t.Fatalf("expired plan still served: %s", p)
	}
	if ok, _ := r.ent.Has(ctx, "u", enum.PaidFeatureRewind); ok {
		t.Fatal("expired plan keeps REWIND")
	}
	if q, _ := r.ent.Quota(ctx, "u", enum.QuotaKindLikes); q == nil {
		t.Fatal("free plan must have a like limit")
	}
}

func TestLowerPlanEndingFirstDoesNotStickInCache(t *testing.T) {
	r := newRig()
	ctx := t.Context()
	now := r.clk.Now()
	r.grant("u", "PLUS", now.Add(-time.Hour), now.Add(time.Hour), "ACTIVE")
	r.grant("u", "GOLD", now.Add(-time.Hour), now.Add(48*time.Hour), "ACTIVE")
	_, _ = r.ent.PlanOf(ctx, "u")
	r.clk.Advance(2 * time.Hour)
	if p, _ := r.ent.PlanOf(ctx, "u"); p != enum.SubscriptionTierGold {
		t.Fatalf("%s", p)
	}
}

func TestStoreNotificationIsIdempotent(t *testing.T) {
	r := newRig()
	ctx := t.Context()
	raw, _ := json.Marshal(map[string]string{"x": "y"})
	r.apple.notif = storeverify.AppNotification{NotificationUUID: "n-1", Type: "TEST", Raw: raw}
	for range 3 {
		if err := r.subs.HandleAppStoreNotification(ctx, "jws"); err != nil {
			t.Fatal(err)
		}
	}
	if r.st.created != 1 || r.st.notifs["n-1"].ProcessedAt == nil {
		t.Fatalf("created=%d processed=%v", r.st.created, r.st.notifs["n-1"].ProcessedAt)
	}
	// an unprocessed leftover (crash after store) is picked up again
	r.st.notifs["n-2"] = &model.StoreNotification{ID: "id2", Store: "APP_STORE", NotificationID: "n-2", Type: "TEST"}
	r.apple.notif = storeverify.AppNotification{NotificationUUID: "n-2", Type: "TEST", Raw: raw}
	if err := r.subs.HandleAppStoreNotification(ctx, "jws"); err != nil || r.st.notifs["n-2"].ProcessedAt == nil {
		t.Fatalf("retry: %v", err)
	}
	// a concurrent delivery of the same id processes once
	r.apple.notif = storeverify.AppNotification{NotificationUUID: "n-3", Type: "TEST", Raw: raw}
	var wg sync.WaitGroup
	for range 10 {
		wg.Add(1)
		go func() { defer wg.Done(); _ = r.subs.HandleAppStoreNotification(ctx, "jws") }()
	}
	wg.Wait()
	if len(r.st.notifs) != 3 {
		t.Fatalf("notifications %d", len(r.st.notifs))
	}
	// forged payloads and empty ones are INVALID_PURCHASE
	r.apple.err = storeverify.ErrInvalid
	if err := r.subs.HandleAppStoreNotification(ctx, "forged"); code(err) != apperror.CodeInvalidPurchase {
		t.Fatalf("forged: %v", err)
	}
	r.apple.err = nil
	r.apple.notif = storeverify.AppNotification{}
	if err := r.subs.HandleAppStoreNotification(ctx, "empty"); code(err) != apperror.CodeInvalidPurchase {
		t.Fatalf("empty: %v", err)
	}
	r.apple.err = storeverify.ErrUnavailable
	if err := r.subs.HandleAppStoreNotification(ctx, "x"); code(err) != apperror.CodeStoreUnavailable {
		t.Fatalf("unavailable: %v", err)
	}
}

func TestApplyRevokedEndsAccessAndOtherOwnerRefused(t *testing.T) {
	r := newRig()
	ctx := t.Context()
	now := r.clk.Now()
	prod := model.SubscriptionProducts[0]
	st := storeverify.Subscription{
		ProductID: prod.ID, OriginalTransactionID: "orig-1", TransactionID: "t-1", PurchasedAt: now.Add(-time.Hour),
		ExpiresAt: now.Add(30 * 24 * time.Hour), Status: enum.StoreTransactionStatusActive, AutoRenew: true,
	}
	if err := r.subs.Apply(ctx, "u1", enum.SubscriptionStoreAppStore, st); err != nil {
		t.Fatal(err)
	}
	if p, _ := r.ent.PlanOf(ctx, "u1"); p != prod.Tier {
		t.Fatalf("plan %s", p)
	}
	// SUB-8: another member cannot take the same store subscription
	if err := r.subs.Apply(ctx, "u2", enum.SubscriptionStoreAppStore, st); code(err) != apperror.CodePurchaseBelongsToAnotherAccount {
		t.Fatalf("second owner: %v", err)
	}
	// SUB-17: a refund removes access immediately
	st.Status, st.RevokedAt = enum.StoreTransactionStatusRevoked, &now
	if err := r.subs.Apply(ctx, "u1", enum.SubscriptionStoreAppStore, st); err != nil {
		t.Fatal(err)
	}
	r.clk.Advance(time.Second)
	if p, _ := r.ent.PlanOf(ctx, "u1"); p != enum.SubscriptionTierFree {
		t.Fatalf("revoked still has %s", p)
	}
	// unknown product
	st.ProductID = "nope"
	if err := r.subs.Apply(ctx, "u1", enum.SubscriptionStoreAppStore, st); code(err) != apperror.CodeUnknownProduct {
		t.Fatalf("unknown product: %v", err)
	}
}

func TestPromoRedeemRules(t *testing.T) {
	r := newRig()
	ctx := t.Context()
	now := r.clk.Now()
	one := 1
	past := now.Add(-time.Hour)
	r.st.promos["GOOD1234"] = &model.PromoCode{ID: "p1", Code: "GOOD1234", Plan: "GOLD", DurationDays: 30, IsActive: true}
	r.st.promos["ONCE1234"] = &model.PromoCode{ID: "p2", Code: "ONCE1234", Plan: "PLUS", DurationDays: 7, IsActive: true, MaxRedemptions: &one}
	r.st.promos["OLD12345"] = &model.PromoCode{ID: "p3", Code: "OLD12345", Plan: "PLUS", DurationDays: 7, IsActive: true, ExpiresAt: &past}
	r.st.promos["OFF12345"] = &model.PromoCode{ID: "p4", Code: "OFF12345", Plan: "PLUS", DurationDays: 7, IsActive: false}

	if err := r.promo.Redeem(ctx, "u1", " good1234 "); err != nil { // case-insensitive, trimmed
		t.Fatal(err)
	}
	if p, _ := r.ent.PlanOf(ctx, "u1"); p != enum.SubscriptionTierGold {
		t.Fatalf("plan after promo: %s", p)
	}
	if err := r.promo.Redeem(ctx, "u1", "GOOD1234"); code(err) != apperror.CodePromoCodeAlreadyRedeemed {
		t.Fatalf("twice: %v", err)
	}
	for _, c := range []string{"OLD12345", "OFF12345", "NOSUCH99"} {
		if err := r.promo.Redeem(ctx, "u1", c); code(err) != apperror.CodePromoCodeInvalid {
			t.Errorf("%s: %v", c, err)
		}
	}
	// maxRedemptions is exact under concurrency
	var wg sync.WaitGroup
	var ok sync.Map
	for i := range 8 {
		wg.Add(1)
		go func() {
			defer wg.Done()
			uid := fmt.Sprintf("c%d", i)
			if r.promo.Redeem(ctx, uid, "ONCE1234") == nil {
				ok.Store(uid, true)
			}
		}()
	}
	wg.Wait()
	n := 0
	ok.Range(func(any, any) bool { n++; return true })
	if n != 1 {
		t.Fatalf("%d redemptions of a code with max 1", n)
	}
}

func TestPromoGuessingIsThrottled(t *testing.T) {
	r := newRig()
	ctx := t.Context()
	for range model.CodeAttemptsLimit {
		if err := r.promo.Redeem(ctx, "u1", "NOSUCH99"); code(err) != apperror.CodePromoCodeInvalid {
			t.Fatalf("%v", err)
		}
	}
	err := r.promo.Redeem(ctx, "u1", "NOSUCH99")
	var ae *apperror.Error
	if !errors.As(err, &ae) || ae.Code != apperror.CodeTooManyAttempts || ae.Extra["retryAfterSeconds"] == nil {
		t.Fatalf("eleventh attempt: %v", err)
	}
	// another member is not affected
	if err := r.promo.Redeem(ctx, "u2", "NOSUCH99"); code(err) != apperror.CodePromoCodeInvalid {
		t.Fatalf("other member: %v", err)
	}
}
