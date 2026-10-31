package biz

import (
	"context"
	"encoding/base64"
	"encoding/json"
	"fmt"

	"api/common/apperror"
	"api/common/ids"
	"api/component/storeverify"
	"api/internal/enum"
	"api/module/subscriptions/model"
)

// playNotificationTypes names SubscriptionNotification.notificationType; the rest are TYPE_<n>.
var playNotificationTypes = map[int]string{
	1: "SUBSCRIPTION_RECOVERED", 2: "SUBSCRIPTION_RENEWED", 3: "SUBSCRIPTION_CANCELED", 4: "SUBSCRIPTION_PURCHASED",
	5: "SUBSCRIPTION_ON_HOLD", 6: "SUBSCRIPTION_IN_GRACE_PERIOD", 7: "SUBSCRIPTION_RESTARTED",
	8: "SUBSCRIPTION_PRICE_CHANGE_CONFIRMED", 9: "SUBSCRIPTION_DEFERRED", 10: "SUBSCRIPTION_PAUSED",
	11: "SUBSCRIPTION_PAUSE_SCHEDULE_CHANGED", 12: "SUBSCRIPTION_REVOKED", 13: "SUBSCRIPTION_EXPIRED",
	17: "SUBSCRIPTION_ITEMS_CHANGED", 20: "SUBSCRIPTION_PENDING_PURCHASE_CANCELED",
}

const (
	playRevokedType = 12
	// voidedSubscription and voidedOneTime are voidedPurchaseNotification.productType.
	voidedSubscription = 1
	voidedOneTime      = 2
)

// PubSubPush is the Pub/Sub push envelope of a Real-time Developer Notification.
type PubSubPush struct {
	Message *struct {
		Data        string `json:"data"`
		MessageID   string `json:"messageId"`
		PublishTime string `json:"publishTime,omitempty"`
	} `json:"message"`
	Subscription string `json:"subscription,omitempty"`
}

type developerNotification struct {
	PackageName              string `json:"packageName"`
	SubscriptionNotification *struct {
		NotificationType int    `json:"notificationType"`
		PurchaseToken    string `json:"purchaseToken"`
		SubscriptionID   string `json:"subscriptionId"`
	} `json:"subscriptionNotification"`
	VoidedPurchaseNotification *struct {
		PurchaseToken string `json:"purchaseToken"`
		OrderID       string `json:"orderId"`
		ProductType   int    `json:"productType"`
	} `json:"voidedPurchaseNotification"`
	TestNotification json.RawMessage `json:"testNotification"`
}

// VerifyPlayPush is the Pub/Sub push JWT check of the webhook.
func (s *Subscriptions) VerifyPlayPush(ctx context.Context, authorization string) bool {
	return s.d.Stores.GooglePlay.VerifyPush(ctx, authorization)
}

// VerifyPlayPurchase is SUB-7 (Google): verified, bound and acknowledged on the server.
func (s *Subscriptions) VerifyPlayPurchase(ctx context.Context, userID, productID, purchaseToken string) (MySubscription, error) {
	if err := s.verifyPlay(ctx, userID, productID, purchaseToken); err != nil {
		return MySubscription{}, err
	}
	return s.MySubscription(ctx, userID)
}

// verifyPlay checks a token (and its product unless productID is empty, a restore), then syncs it.
func (s *Subscriptions) verifyPlay(ctx context.Context, userID, productID, token string) error {
	st, err := s.d.Stores.GooglePlay.Subscription(ctx, token)
	if err != nil {
		return storeErr(err)
	}
	if st.Pending || (productID != "" && st.ProductID != productID) {
		return model.ErrInvalidPurchase
	}
	if err := ownedBy(st.AccountToken, userID); err != nil {
		return err
	}
	return s.syncPlay(ctx, userID, st)
}

// syncPlay writes the state, ends the purchase it replaced, then acknowledges once access is
// recorded (Play refunds an unacknowledged purchase after 3 days).
func (s *Subscriptions) syncPlay(ctx context.Context, userID string, st storeverify.Subscription) error {
	if err := s.Apply(ctx, userID, enum.SubscriptionStorePlayStore, st); err != nil {
		return err
	}
	if st.LinkedPurchaseToken != "" {
		if err := s.endLinked(ctx, userID, st.LinkedPurchaseToken); err != nil {
			return err
		}
	}
	grants := st.Status == enum.StoreTransactionStatusActive || st.Status == enum.StoreTransactionStatusGrace
	if grants && !st.Acknowledged {
		if err := s.d.Stores.GooglePlay.Acknowledge(ctx, st.ProductID, st.OriginalTransactionID); err != nil {
			return storeErr(err)
		}
	}
	return nil
}

// endLinked: an upgrade, downgrade or resubscribe ends the old token so one entitlement stays.
func (s *Subscriptions) endLinked(ctx context.Context, userID, linkedToken string) error {
	old, err := s.store.TransactionByOriginal(ctx, enum.SubscriptionStorePlayStore, linkedToken)
	if err != nil || old == nil || old.UserID != userID {
		return err
	}
	switch enum.StoreTransactionStatus(old.Status) {
	case enum.StoreTransactionStatusActive, enum.StoreTransactionStatusGrace, enum.StoreTransactionStatusOnHold:
	default:
		return nil
	}
	if err := s.store.EndTransaction(ctx, old.ID, s.d.Clock.Now()); err != nil {
		return err
	}
	s.d.Log.InfoContext(ctx, "subscriptions: linked purchase ended", "transaction", old.ID)
	s.ent.Invalidate(ctx, userID)
	return nil
}

// HandlePlayPush is SUB-12: one Pub/Sub push whose JWT the caller verified. Idempotent on
// messageId; the notification only names the token, the state is re-read from Play (SUB-13).
// A malformed message is INVALID_PURCHASE.
func (s *Subscriptions) HandlePlayPush(ctx context.Context, body PubSubPush) error {
	if body.Message == nil || body.Message.MessageID == "" || body.Message.Data == "" {
		return model.ErrInvalidPurchase
	}
	raw, err := base64.StdEncoding.DecodeString(body.Message.Data)
	if err != nil {
		return model.ErrInvalidPurchase
	}
	var ev developerNotification
	if json.Unmarshal(raw, &ev) != nil {
		return model.ErrInvalidPurchase
	}
	sub, voided := ev.SubscriptionNotification, ev.VoidedPurchaseNotification
	var typ string
	switch {
	case sub != nil:
		if typ = playNotificationTypes[sub.NotificationType]; typ == "" {
			typ = fmt.Sprintf("TYPE_%d", sub.NotificationType)
		}
	case voided != nil:
		typ = "VOIDED_PURCHASE"
	case len(ev.TestNotification) > 0 && string(ev.TestNotification) != "null":
		typ = "TEST"
	default:
		typ = "OTHER"
	}
	now := s.d.Clock.Now()
	row := &model.StoreNotification{
		ID: ids.New(), Store: string(enum.SubscriptionStorePlayStore), NotificationID: body.Message.MessageID, Type: typ,
		Payload: raw, ReceivedAt: now, CreatedAt: now,
	}
	ok, err := s.claimNotification(ctx, row)
	if err != nil || !ok {
		return err
	}
	pkg := s.d.Stores.GooglePlay.PackageName()
	switch {
	case ev.PackageName != "" && ev.PackageName == pkg:
		err = nil
		switch {
		case sub != nil && sub.PurchaseToken != "":
			err = s.onPlaySubscription(ctx, sub.PurchaseToken, sub.NotificationType)
		case voided != nil && voided.PurchaseToken != "" && voided.ProductType == voidedSubscription:
			err = s.onPlayVoided(ctx, voided.PurchaseToken)
		case voided != nil && voided.PurchaseToken != "" && voided.ProductType == voidedOneTime:
			err = s.cons.refund(ctx, enum.SubscriptionStorePlayStore, voided.PurchaseToken)
		}
		if err != nil {
			// A purchase we can never accept is logged and acknowledged; anything transient is a
			// 5xx so Pub/Sub retries.
			ae := apperror.From(err)
			if ae.Status >= 500 {
				return err
			}
			s.d.Log.WarnContext(ctx, "subscriptions: play notification dropped", "message", body.Message.MessageID, "type", typ, "code", ae.Code)
		}
	case ev.PackageName != "":
		s.d.Log.WarnContext(ctx, "subscriptions: play notification for another package ignored", "message", body.Message.MessageID, "package", ev.PackageName)
	}
	return s.store.MarkNotificationProcessed(ctx, row.ID, s.d.Clock.Now())
}

func (s *Subscriptions) onPlaySubscription(ctx context.Context, token string, notificationType int) error {
	existing, err := s.store.TransactionByOriginal(ctx, enum.SubscriptionStorePlayStore, token)
	if err != nil {
		return err
	}
	st, err := s.d.Stores.GooglePlay.Subscription(ctx, token)
	if err != nil {
		return storeErr(err)
	}
	if st.Pending {
		return nil
	}
	var userID string
	if existing != nil {
		userID = existing.UserID
	} else if userID, err = s.userFromAccountToken(ctx, st.AccountToken); err != nil {
		return err
	}
	if userID == "" {
		s.d.Log.WarnContext(ctx, "subscriptions: play notification for no member", "product", st.ProductID)
		return nil
	}
	if notificationType == playRevokedType {
		// SUB-17: removed immediately, as of the notification.
		now := s.d.Clock.Now()
		st.Status, st.RevokedAt, st.AutoRenew = enum.StoreTransactionStatusRevoked, &now, false
	}
	return s.syncPlay(ctx, userID, st)
}

// onPlayVoided: a refunded or charged-back subscription loses access at once.
func (s *Subscriptions) onPlayVoided(ctx context.Context, token string) error {
	t, err := s.store.TransactionByOriginal(ctx, enum.SubscriptionStorePlayStore, token)
	if err != nil || t == nil {
		return err
	}
	revoked := s.d.Clock.Now()
	if t.RevokedAt != nil {
		revoked = *t.RevokedAt
	}
	st := storeverify.Subscription{
		ProductID: t.ProductID, OriginalTransactionID: t.OriginalTransactionID, TransactionID: t.TransactionID,
		Environment: enum.StoreEnvironment(t.Environment), AccountToken: t.UserID, PurchasedAt: t.PurchasedAt,
		ExpiresAt: t.ExpiresAt, Status: enum.StoreTransactionStatusRevoked, RevokedAt: &revoked, IsTrial: t.IsTrial,
		Payload: t.Payload,
	}
	if t.OfferType != nil {
		st.OfferType = ptr(enum.StoreOfferType(*t.OfferType))
	}
	return s.Apply(ctx, t.UserID, enum.SubscriptionStorePlayStore, st)
}
