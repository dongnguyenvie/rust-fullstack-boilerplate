// Package googleplay is the Google Play driver of storeverify: the Android Publisher API
// (purchases.subscriptionsv2.get, purchases.products.get, acknowledge) with the service account
// of GOOGLE_PLAY_SERVICE_ACCOUNT, and the Pub/Sub push JWT check of Real-time Developer
// Notifications (GOOGLE_PLAY_PUBSUB_AUDIENCE, GOOGLE_PLAY_PUBSUB_SERVICE_ACCOUNT_EMAIL).
package googleplay

import (
	"context"
	"encoding/base64"
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"
	"regexp"
	"slices"
	"strings"
	"sync"
	"time"

	"google.golang.org/api/androidpublisher/v3"
	"google.golang.org/api/googleapi"
	"google.golang.org/api/idtoken"
	"google.golang.org/api/option"

	"api/component/storeverify"
	"api/internal/enum"
)

// Config is the GOOGLE_PLAY_* settings.
type Config struct {
	PackageName string
	// ServiceAccount is the service account JSON key, raw or base64.
	ServiceAccount string
	// PubSubAudience is the push endpoint URL the JWT is minted for.
	PubSubAudience string
	// PubSubServiceEmail is the service account the push subscription signs as.
	PubSubServiceEmail string
}

// Store implements storeverify.GooglePlay.
type Store struct {
	cfg Config
	log *slog.Logger
	now func() time.Time

	mu  sync.Mutex
	svc *androidpublisher.Service
}

var _ storeverify.GooglePlay = (*Store)(nil)

// New returns the driver; the API client is made on first use.
func New(cfg Config, log *slog.Logger) *Store {
	return &Store{cfg: cfg, log: log, now: time.Now}
}

// PackageName implements storeverify.GooglePlay.
func (s *Store) PackageName() string { return s.cfg.PackageName }

var bearer = regexp.MustCompile(`(?i)^Bearer\s+(.+)$`)

// VerifyPush implements storeverify.GooglePlay.
func (s *Store) VerifyPush(ctx context.Context, authorization string) bool {
	m := bearer.FindStringSubmatch(authorization)
	if m == nil || s.cfg.PubSubAudience == "" || s.cfg.PubSubServiceEmail == "" {
		return false
	}
	p, err := idtoken.Validate(ctx, m[1], s.cfg.PubSubAudience)
	if err != nil {
		return false
	}
	verified, _ := p.Claims["email_verified"].(bool)
	email, _ := p.Claims["email"].(string)
	return verified && strings.EqualFold(email, s.cfg.PubSubServiceEmail)
}

func (s *Store) service(ctx context.Context) (*androidpublisher.Service, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.svc != nil {
		return s.svc, nil
	}
	if s.cfg.PackageName == "" || s.cfg.ServiceAccount == "" {
		return nil, storeverify.ErrUnavailable
	}
	key := []byte(strings.TrimSpace(s.cfg.ServiceAccount))
	if len(key) > 0 && key[0] != '{' {
		decoded, err := base64.StdEncoding.DecodeString(string(key))
		if err != nil {
			s.log.Warn("google play: service account unusable", "err", err)
			return nil, storeverify.ErrUnavailable
		}
		key = decoded
	}
	// The key comes from our own configuration, not from an external source.
	svc, err := androidpublisher.NewService(context.WithoutCancel(ctx),
		option.WithAuthCredentialsJSON(option.ServiceAccount, key),
		option.WithScopes(androidpublisher.AndroidpublisherScope))
	if err != nil {
		s.log.Warn("google play: service account unusable", "err", err)
		return nil, storeverify.ErrUnavailable
	}
	s.svc = svc
	return svc, nil
}

// mapErr is 400 / 404 / 410 (Play does not know the token for this package) ErrInvalid, anything
// else ErrUnavailable.
func (s *Store) mapErr(op string, err error) error {
	var ge *googleapi.Error
	if errors.As(err, &ge) && (ge.Code == http.StatusBadRequest || ge.Code == http.StatusNotFound || ge.Code == http.StatusGone) {
		return storeverify.ErrInvalid
	}
	if errors.Is(err, storeverify.ErrUnavailable) {
		return err
	}
	s.log.Warn("google play: Android Publisher call failed", "op", op, "err", err)
	return storeverify.ErrUnavailable
}

// Subscription implements storeverify.GooglePlay.
func (s *Store) Subscription(ctx context.Context, purchaseToken string) (storeverify.Subscription, error) {
	svc, err := s.service(ctx)
	if err != nil {
		return storeverify.Subscription{}, err
	}
	p, err := svc.Purchases.Subscriptionsv2.Get(s.cfg.PackageName, purchaseToken).Context(ctx).Do()
	if err != nil {
		return storeverify.Subscription{}, s.mapErr("subscriptionsv2.get", err)
	}
	return s.toState(purchaseToken, p)
}

func (s *Store) toState(token string, p *androidpublisher.SubscriptionPurchaseV2) (storeverify.Subscription, error) {
	if len(p.LineItems) == 0 || p.LineItems[0].ProductId == "" || p.LineItems[0].ExpiryTime == "" {
		return storeverify.Subscription{}, storeverify.ErrInvalid
	}
	line := p.LineItems[0]
	expires, err := time.Parse(time.RFC3339Nano, line.ExpiryTime)
	if err != nil {
		return storeverify.Subscription{}, storeverify.ErrInvalid
	}
	now := s.now()
	raw := p.SubscriptionState
	var status enum.StoreTransactionStatus
	switch raw {
	case "SUBSCRIPTION_STATE_ACTIVE":
		status = enum.StoreTransactionStatusActive
	case "SUBSCRIPTION_STATE_CANCELED":
		// Cancelled by the member: access runs to the end of the paid period.
		status = enum.StoreTransactionStatusActive
	case "SUBSCRIPTION_STATE_IN_GRACE_PERIOD":
		status = enum.StoreTransactionStatusGrace
	case "SUBSCRIPTION_STATE_ON_HOLD", "SUBSCRIPTION_STATE_PAUSED":
		// No access until the member pays or resumes.
		status = enum.StoreTransactionStatusOnHold
	default:
		status = enum.StoreTransactionStatusExpired
	}
	if status == enum.StoreTransactionStatusActive && !expires.After(now) {
		status = enum.StoreTransactionStatusExpired
	}
	var tags []string
	if line.OfferDetails != nil {
		tags = line.OfferDetails.OfferTags
	}
	sub := storeverify.Subscription{
		ProductID: line.ProductId, OriginalTransactionID: token, TransactionID: token,
		Environment: enum.StoreEnvironmentProduction, PurchasedAt: now, ExpiresAt: expires, Status: status,
		// SUB-25: offer tags carry the convention `trial` / `promo`.
		IsTrial:             slices.Contains(tags, "trial"),
		LinkedPurchaseToken: p.LinkedPurchaseToken,
		Acknowledged:        p.AcknowledgementState == "ACKNOWLEDGEMENT_STATE_ACKNOWLEDGED",
		Pending:             raw == "SUBSCRIPTION_STATE_PENDING",
	}
	if line.LatestSuccessfulOrderId != "" {
		sub.TransactionID = line.LatestSuccessfulOrderId
	}
	if p.TestPurchase != nil {
		sub.Environment = enum.StoreEnvironmentSandbox
	}
	if p.ExternalAccountIdentifiers != nil {
		sub.AccountToken = p.ExternalAccountIdentifiers.ObfuscatedExternalAccountId
	}
	if t, err := time.Parse(time.RFC3339Nano, p.StartTime); err == nil {
		sub.PurchasedAt = t
	}
	if raw == "SUBSCRIPTION_STATE_ACTIVE" || raw == "SUBSCRIPTION_STATE_IN_GRACE_PERIOD" {
		sub.AutoRenew = line.AutoRenewingPlan != nil && line.AutoRenewingPlan.AutoRenewEnabled
	}
	if status == enum.StoreTransactionStatusGrace {
		sub.GraceExpiresAt = &expires
	}
	switch {
	case sub.IsTrial:
		o := enum.StoreOfferTypeIntroductory
		sub.OfferType = &o
	case slices.Contains(tags, "promo"):
		o := enum.StoreOfferTypeOfferCode
		sub.OfferType = &o
	}
	sub.Payload, _ = json.Marshal(map[string]any{"purchase": p})
	return sub, nil
}

// Product implements storeverify.GooglePlay.
func (s *Store) Product(ctx context.Context, productID, purchaseToken string) (storeverify.PlayProduct, error) {
	svc, err := s.service(ctx)
	if err != nil {
		return storeverify.PlayProduct{}, err
	}
	p, err := svc.Purchases.Products.Get(s.cfg.PackageName, productID, purchaseToken).Context(ctx).Do()
	if err != nil {
		return storeverify.PlayProduct{}, s.mapErr("products.get", err)
	}
	return storeverify.PlayProduct{PurchaseState: p.PurchaseState, OrderID: p.OrderId, AccountID: p.ObfuscatedExternalAccountId}, nil
}

// Acknowledge implements storeverify.GooglePlay.
func (s *Store) Acknowledge(ctx context.Context, productID, purchaseToken string) error {
	svc, err := s.service(ctx)
	if err != nil {
		return err
	}
	err = svc.Purchases.Subscriptions.Acknowledge(s.cfg.PackageName, productID, purchaseToken,
		&androidpublisher.SubscriptionPurchasesAcknowledgeRequest{}).Context(ctx).Do()
	if err != nil {
		return s.mapErr("subscriptions.acknowledge", err)
	}
	return nil
}
