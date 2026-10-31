package biz

import (
	"context"
	"errors"
	"strings"

	"api/common/apperror"
	"api/common/ids"
	"api/component/storeverify"
	"api/internal/enum"
	"api/module/subscriptions/model"
)

// App Store Server Notification v2 types that change a subscription (SUB-12); any other is
// stored and acknowledged.
var handledAppStoreNotifications = map[string]bool{
	"SUBSCRIBED": true, "DID_RENEW": true, "DID_CHANGE_RENEWAL_STATUS": true, "DID_FAIL_TO_RENEW": true,
	"GRACE_PERIOD_EXPIRED": true, "EXPIRED": true, "REFUND": true, "REVOKE": true,
	// Plan and renewal-date changes carry no new access but refresh the stored state.
	"DID_CHANGE_RENEWAL_PREF": true, "REFUND_REVERSED": true, "RENEWAL_EXTENDED": true,
}

func normaliseID(id string) string { return strings.ToLower(id) }

// ownedBy is SUB-9: the purchase must carry this member's id as its account token.
func ownedBy(token, userID string) error {
	if token == "" {
		return model.ErrInvalidPurchase
	}
	if !strings.EqualFold(token, userID) {
		return model.ErrPurchaseBelongsToAnotherAccount
	}
	return nil
}

// VerifyAppStorePurchase is SUB-7: verify a signed transaction, bind it to the member and grant
// what it buys.
func (s *Subscriptions) VerifyAppStorePurchase(ctx context.Context, userID, signedTransaction string) (MySubscription, error) {
	if err := s.verifyAppStore(ctx, userID, signedTransaction); err != nil {
		return MySubscription{}, err
	}
	return s.MySubscription(ctx, userID)
}

func (s *Subscriptions) verifyAppStore(ctx context.Context, userID, signed string) error {
	t, err := s.d.Stores.AppStore.VerifyTransaction(ctx, signed)
	if err != nil {
		return storeErr(err)
	}
	if err := ownedBy(t.AppAccountToken, userID); err != nil {
		return err
	}
	st, err := s.d.Stores.AppStore.CurrentState(ctx, t, "")
	if err != nil {
		return storeErr(err)
	}
	return s.Apply(ctx, userID, enum.SubscriptionStoreAppStore, st)
}

// restoreEach is SUB-10: runs verify for each item; a purchase that fails verification or belongs
// to someone else is skipped, the call fails only if nothing worked. A store outage fails at once.
func restoreEach(items []string, verify func(string) error) error {
	var first error
	restored := 0
	for i, item := range items {
		if i == model.RestoreMax {
			break
		}
		err := verify(item)
		if err == nil {
			restored++
			continue
		}
		var ae *apperror.Error
		if !errors.As(err, &ae) || ae.Code == apperror.CodeStoreUnavailable || ae.Status >= 500 {
			return err
		}
		if first == nil {
			first = err
		}
	}
	if restored == 0 && first != nil {
		return first
	}
	return nil
}

// RestorePurchases is SUB-10: re-run the verification for what the device's store still holds.
func (s *Subscriptions) RestorePurchases(ctx context.Context, userID string, store enum.SubscriptionStore, signedTransactions, purchaseTokens []string) (MySubscription, error) {
	var err error
	switch store {
	case enum.SubscriptionStoreAppStore:
		err = restoreEach(signedTransactions, func(signed string) error { return s.verifyAppStore(ctx, userID, signed) })
	case enum.SubscriptionStorePlayStore:
		err = restoreEach(purchaseTokens, func(token string) error { return s.verifyPlay(ctx, userID, "", token) })
	default:
		err = model.ErrStoreNotSupported
	}
	if err != nil {
		return MySubscription{}, err
	}
	return s.MySubscription(ctx, userID)
}

// HandleAppStoreNotification is SUB-12, SUB-13: the payload only names the subscription that
// changed; its state is read from the App Store Server API. Idempotent on notificationUUID.
// A forged payload is INVALID_PURCHASE.
func (s *Subscriptions) HandleAppStoreNotification(ctx context.Context, signedPayload string) error {
	n, err := s.d.Stores.AppStore.VerifyNotification(ctx, signedPayload)
	if err != nil {
		return storeErr(err)
	}
	if n.NotificationUUID == "" || n.Type == "" {
		return model.ErrInvalidPurchase
	}
	now := s.d.Clock.Now()
	row := &model.StoreNotification{
		ID: ids.New(), Store: string(enum.SubscriptionStoreAppStore), NotificationID: n.NotificationUUID, Type: n.Type,
		Payload: n.Raw, ReceivedAt: now, CreatedAt: now,
	}
	if n.Subtype != "" {
		row.Subtype = ptr(n.Subtype)
	}
	ok, err := s.claimNotification(ctx, row)
	if err != nil || !ok {
		return err
	}
	if handledAppStoreNotifications[n.Type] {
		if err := s.applyAppStoreNotification(ctx, n); err != nil {
			return err
		}
	}
	return s.store.MarkNotificationProcessed(ctx, row.ID, s.d.Clock.Now())
}

func (s *Subscriptions) applyAppStoreNotification(ctx context.Context, n storeverify.AppNotification) error {
	if n.SignedTransactionInfo == "" {
		return nil
	}
	t, err := s.d.Stores.AppStore.VerifyTransaction(ctx, n.SignedTransactionInfo)
	if err != nil {
		return storeErr(err)
	}
	original := t.OriginalTransactionID
	if original == "" {
		original = t.TransactionID
	}
	if original == "" {
		return nil
	}
	// SUB-46: a consumable's refund debits the balance; it has no subscription state.
	if _, ok := model.ConsumableProductByID(t.ProductID); ok {
		if n.Type == "REFUND" || n.Type == "REVOKE" {
			return s.cons.refund(ctx, enum.SubscriptionStoreAppStore, t.TransactionID)
		}
		return nil
	}
	existing, err := s.store.TransactionByOriginal(ctx, enum.SubscriptionStoreAppStore, original)
	if err != nil {
		return err
	}
	var userID string
	if existing != nil {
		userID = existing.UserID
	} else if userID, err = s.userFromAccountToken(ctx, t.AppAccountToken); err != nil {
		return err
	}
	if userID == "" {
		s.d.Log.WarnContext(ctx, "subscriptions: notification for no member", "notification", n.NotificationUUID, "transaction", original)
		return nil
	}
	st, err := s.d.Stores.AppStore.CurrentState(ctx, t, n.SignedRenewalInfo)
	if err != nil {
		return storeErr(err)
	}
	now := s.d.Clock.Now()
	switch {
	case n.Type == "REFUND" || n.Type == "REVOKE":
		// SUB-17: removed immediately, as of the notification.
		st.Status = enum.StoreTransactionStatusRevoked
		if st.RevokedAt == nil {
			st.RevokedAt = &now
		}
	case n.Type == "DID_FAIL_TO_RENEW" && n.Subtype != "GRACE_PERIOD":
		// No grace period: access ends now unless the store lookup already says so.
		if st.Status == enum.StoreTransactionStatusActive && !st.ExpiresAt.After(now) {
			st.Status = enum.StoreTransactionStatusOnHold
		}
	}
	return s.Apply(ctx, userID, enum.SubscriptionStoreAppStore, st)
}
