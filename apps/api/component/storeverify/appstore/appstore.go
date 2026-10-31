// Package appstore is the App Store driver of storeverify: signed transactions, renewal info and
// Server Notifications v2 verified against the Apple roots (APP_STORE_ROOT_CERTS), and the App
// Store Server API (Get All Subscription Statuses) signed with the In-App Purchase key.
// Production accepts Sandbox data only with APP_STORE_ACCEPT_SANDBOX=true (App Review and TestFlight purchases are sandbox).
package appstore

import (
	"context"
	"crypto/ecdsa"
	"crypto/x509"
	"encoding/base64"
	"encoding/json"
	"encoding/pem"
	"errors"
	"io"
	"log/slog"
	"net/http"
	"net/url"
	"strings"
	"time"

	"github.com/golang-jwt/jwt/v5"

	"api/component/storeverify"
	"api/internal/enum"
)

// Config is the APP_STORE_* settings.
type Config struct {
	BundleID   string
	IssuerID   string
	KeyID      string
	PrivateKey string
	// Environment is Sandbox or Production.
	Environment string
	AppAppleID  string
	RootCerts   []string
	// AcceptSandbox lets Production also take Sandbox data (App Review, TestFlight): off by default,
	// so a sandbox transaction grants nothing in production (APP_STORE_ACCEPT_SANDBOX).
	AcceptSandbox bool
}

const (
	productionHost = "https://api.storekit.itunes.apple.com"
	sandboxHost    = "https://api.storekit-sandbox.itunes.apple.com"
	envProduction  = "Production"
	envSandbox     = "Sandbox"
)

// Store implements storeverify.AppStore.
type Store struct {
	cfg   Config
	roots []*x509.Certificate
	key   *ecdsa.PrivateKey
	http  *http.Client
	log   *slog.Logger
	now   func() time.Time
}

var _ storeverify.AppStore = (*Store)(nil)

// New returns the driver. Unusable settings are logged: verification then answers
// ErrUnavailable, and the API lookup falls back to the signed data.
func New(cfg Config, log *slog.Logger) *Store {
	s := &Store{cfg: cfg, http: &http.Client{Timeout: 15 * time.Second}, log: log, now: time.Now}
	roots, err := parseRoots(cfg.RootCerts)
	if err != nil {
		log.Warn("app store: root certificates unusable", "err", err)
	}
	s.roots = roots
	if cfg.PrivateKey != "" {
		if s.key, err = parseKey(cfg.PrivateKey); err != nil {
			log.Warn("app store: private key unusable", "err", err)
		}
	}
	return s
}

// parseKey reads the .p8 key, base64 of the PEM file or the PEM itself.
func parseKey(v string) (*ecdsa.PrivateKey, error) {
	raw := []byte(v)
	if !strings.Contains(v, "BEGIN") {
		decoded, err := base64.StdEncoding.DecodeString(strings.TrimSpace(v))
		if err != nil {
			return nil, err
		}
		raw = decoded
	}
	block, _ := pem.Decode(raw)
	if block == nil {
		return nil, errors.New("no PEM block")
	}
	k, err := x509.ParsePKCS8PrivateKey(block.Bytes)
	if err != nil {
		return nil, err
	}
	ec, ok := k.(*ecdsa.PrivateKey)
	if !ok {
		return nil, errors.New("not an ECDSA key")
	}
	return ec, nil
}

// environments accepted for signed data: Production takes Sandbox only with AcceptSandbox.
func (s *Store) environments() []string {
	if s.cfg.Environment == envProduction {
		if s.cfg.AcceptSandbox {
			return []string{envProduction, envSandbox}
		}
		return []string{envProduction}
	}
	return []string{envSandbox, "Xcode", "LocalTesting"}
}

func (s *Store) acceptEnvironment(env string) bool {
	for _, e := range s.environments() {
		if e == env {
			return true
		}
	}
	return false
}

// verify checks a signed payload; a misconfigured verifier is ErrUnavailable, anything else
// rejected is ErrInvalid.
func (s *Store) verify(signed string) ([]byte, error) {
	if s.cfg.BundleID == "" || len(s.roots) == 0 {
		return nil, storeverify.ErrUnavailable
	}
	payload, err := verifyJWS(signed, s.roots, s.now())
	if err != nil {
		s.log.Warn("app store: signed data rejected", "err", err)
		return nil, storeverify.ErrInvalid
	}
	return payload, nil
}

// transactionPayload is the fields of JWSTransactionDecodedPayload read here.
type transactionPayload struct {
	TransactionID         string `json:"transactionId"`
	OriginalTransactionID string `json:"originalTransactionId"`
	BundleID              string `json:"bundleId"`
	ProductID             string `json:"productId"`
	PurchaseDate          *int64 `json:"purchaseDate"`
	ExpiresDate           *int64 `json:"expiresDate"`
	RevocationDate        *int64 `json:"revocationDate"`
	AppAccountToken       string `json:"appAccountToken"`
	Environment           string `json:"environment"`
	OfferType             int    `json:"offerType"`
	OfferDiscountType     string `json:"offerDiscountType"`
}

// renewalPayload is the fields of JWSRenewalInfoDecodedPayload read here.
type renewalPayload struct {
	AutoRenewStatus        *int   `json:"autoRenewStatus"`
	GracePeriodExpiresDate *int64 `json:"gracePeriodExpiresDate"`
	Environment            string `json:"environment"`
}

type notificationPayload struct {
	NotificationType string `json:"notificationType"`
	Subtype          string `json:"subtype"`
	NotificationUUID string `json:"notificationUUID"`
	Data             *struct {
		AppAppleID            json.Number `json:"appAppleId"`
		BundleID              string      `json:"bundleId"`
		Environment           string      `json:"environment"`
		SignedTransactionInfo string      `json:"signedTransactionInfo"`
		SignedRenewalInfo     string      `json:"signedRenewalInfo"`
	} `json:"data"`
}

func millis(v *int64) *time.Time {
	if v == nil {
		return nil
	}
	t := time.UnixMilli(*v).UTC()
	return &t
}

func environmentOf(env string) enum.StoreEnvironment {
	if env == envProduction || env == "" {
		return enum.StoreEnvironmentProduction
	}
	return enum.StoreEnvironmentSandbox
}

// VerifyTransaction implements storeverify.AppStore.
func (s *Store) VerifyTransaction(_ context.Context, signed string) (storeverify.AppTransaction, error) {
	raw, err := s.verify(signed)
	if err != nil {
		return storeverify.AppTransaction{}, err
	}
	var p transactionPayload
	if json.Unmarshal(raw, &p) != nil || p.BundleID != s.cfg.BundleID || !s.acceptEnvironment(p.Environment) {
		return storeverify.AppTransaction{}, storeverify.ErrInvalid
	}
	return storeverify.AppTransaction{
		TransactionID: p.TransactionID, OriginalTransactionID: p.OriginalTransactionID, ProductID: p.ProductID,
		AppAccountToken: p.AppAccountToken, Environment: environmentOf(p.Environment),
		PurchaseDate: millis(p.PurchaseDate), ExpiresDate: millis(p.ExpiresDate), RevocationDate: millis(p.RevocationDate),
		OfferType: p.OfferType, OfferDiscountType: p.OfferDiscountType, Raw: raw,
	}, nil
}

// VerifyNotification implements storeverify.AppStore.
func (s *Store) VerifyNotification(_ context.Context, signedPayload string) (storeverify.AppNotification, error) {
	raw, err := s.verify(signedPayload)
	if err != nil {
		return storeverify.AppNotification{}, err
	}
	var p notificationPayload
	if json.Unmarshal(raw, &p) != nil {
		return storeverify.AppNotification{}, storeverify.ErrInvalid
	}
	n := storeverify.AppNotification{
		NotificationUUID: p.NotificationUUID, Type: p.NotificationType, Subtype: p.Subtype, Raw: raw,
	}
	if p.Data != nil {
		if p.Data.BundleID != s.cfg.BundleID || !s.acceptEnvironment(p.Data.Environment) {
			return storeverify.AppNotification{}, storeverify.ErrInvalid
		}
		if p.Data.Environment == envProduction && s.cfg.AppAppleID != "" && p.Data.AppAppleID.String() != s.cfg.AppAppleID {
			return storeverify.AppNotification{}, storeverify.ErrInvalid
		}
		n.SignedTransactionInfo, n.SignedRenewalInfo = p.Data.SignedTransactionInfo, p.Data.SignedRenewalInfo
	}
	return n, nil
}

// decodeRenewal verifies signed renewal info; a rejected one is ignored (nil).
func (s *Store) decodeRenewal(signed string) (*renewalPayload, json.RawMessage, error) {
	if signed == "" {
		return nil, nil, nil
	}
	raw, err := s.verify(signed)
	if errors.Is(err, storeverify.ErrInvalid) {
		return nil, nil, nil
	}
	if err != nil {
		return nil, nil, err
	}
	var r renewalPayload
	if json.Unmarshal(raw, &r) != nil {
		return nil, nil, nil
	}
	return &r, raw, nil
}

// CurrentState implements storeverify.AppStore.
func (s *Store) CurrentState(ctx context.Context, t storeverify.AppTransaction, signedRenewal string) (storeverify.Subscription, error) {
	original := t.OriginalTransactionID
	if original == "" {
		original = t.TransactionID
	}
	if original == "" {
		return storeverify.Subscription{}, storeverify.ErrInvalid
	}
	if s.key == nil || s.cfg.IssuerID == "" || s.cfg.KeyID == "" || s.cfg.BundleID == "" {
		renewal, rawRenewal, err := s.decodeRenewal(signedRenewal)
		if err != nil {
			return storeverify.Subscription{}, err
		}
		return s.fromSignedData(t, renewal, rawRenewal, ""), nil
	}
	return s.Lookup(ctx, original, t.Environment)
}

type statusesResponse struct {
	Data []struct {
		LastTransactions []struct {
			OriginalTransactionID string `json:"originalTransactionId"`
			Status                int    `json:"status"`
			SignedTransactionInfo string `json:"signedTransactionInfo"`
			SignedRenewalInfo     string `json:"signedRenewalInfo"`
		} `json:"lastTransactions"`
	} `json:"data"`
}

// statusOf maps the App Store Server API status (1 active, 2 expired, 3 billing retry, 4 grace,
// 5 revoked).
var statusOf = map[int]enum.StoreTransactionStatus{
	1: enum.StoreTransactionStatusActive,
	2: enum.StoreTransactionStatusExpired,
	3: enum.StoreTransactionStatusOnHold,
	4: enum.StoreTransactionStatusGrace,
	5: enum.StoreTransactionStatusRevoked,
}

// Lookup implements storeverify.AppStore.
func (s *Store) Lookup(ctx context.Context, originalTransactionID string, env enum.StoreEnvironment) (storeverify.Subscription, error) {
	if s.key == nil || s.cfg.IssuerID == "" || s.cfg.KeyID == "" || s.cfg.BundleID == "" {
		return storeverify.Subscription{}, storeverify.ErrUnavailable
	}
	host := productionHost
	if env == enum.StoreEnvironmentSandbox {
		host = sandboxHost
	}
	token, err := s.apiToken()
	if err != nil {
		s.log.Warn("app store: API token", "err", err)
		return storeverify.Subscription{}, storeverify.ErrUnavailable
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodGet,
		host+"/inApps/v1/subscriptions/"+url.PathEscape(originalTransactionID), nil)
	if err != nil {
		return storeverify.Subscription{}, err
	}
	req.Header.Set("Authorization", "Bearer "+token)
	res, err := s.http.Do(req)
	if err != nil {
		s.log.Warn("app store: status lookup failed", "err", err)
		return storeverify.Subscription{}, storeverify.ErrUnavailable
	}
	defer func() { _ = res.Body.Close() }()
	body, err := io.ReadAll(io.LimitReader(res.Body, 4<<20))
	if err != nil {
		return storeverify.Subscription{}, storeverify.ErrUnavailable
	}
	switch {
	case res.StatusCode == http.StatusNotFound || res.StatusCode == http.StatusBadRequest:
		return storeverify.Subscription{}, storeverify.ErrInvalid
	case res.StatusCode != http.StatusOK:
		s.log.Warn("app store: status lookup failed", "status", res.StatusCode)
		return storeverify.Subscription{}, storeverify.ErrUnavailable
	}
	var r statusesResponse
	if err := json.Unmarshal(body, &r); err != nil {
		return storeverify.Subscription{}, storeverify.ErrUnavailable
	}
	for _, group := range r.Data {
		for _, item := range group.LastTransactions {
			if item.OriginalTransactionID != originalTransactionID || item.SignedTransactionInfo == "" {
				continue
			}
			latest, err := s.VerifyTransaction(ctx, item.SignedTransactionInfo)
			if err != nil {
				return storeverify.Subscription{}, err
			}
			renewal, rawRenewal, err := s.decodeRenewal(item.SignedRenewalInfo)
			if err != nil {
				return storeverify.Subscription{}, err
			}
			return s.fromSignedData(latest, renewal, rawRenewal, statusOf[item.Status]), nil
		}
	}
	return storeverify.Subscription{}, storeverify.ErrInvalid
}

// apiToken is the App Store Server API bearer token (ES256, 20 minutes).
func (s *Store) apiToken() (string, error) {
	now := s.now()
	t := jwt.NewWithClaims(jwt.SigningMethodES256, jwt.MapClaims{
		"iss": s.cfg.IssuerID, "iat": now.Unix(), "exp": now.Add(20 * time.Minute).Unix(),
		"aud": "appstoreconnect-v1", "bid": s.cfg.BundleID,
	})
	t.Header["kid"] = s.cfg.KeyID
	return t.SignedString(s.key)
}

// appleOfferType is SUB-25: Apple's offerType 1, 2, 3.
var appleOfferType = map[int]enum.StoreOfferType{
	1: enum.StoreOfferTypeIntroductory,
	2: enum.StoreOfferTypePromotional,
	3: enum.StoreOfferTypeOfferCode,
}

// fromSignedData is the state of t; status is the API's when known, else derived from the dates.
func (s *Store) fromSignedData(t storeverify.AppTransaction, renewal *renewalPayload, rawRenewal json.RawMessage,
	status enum.StoreTransactionStatus,
) storeverify.Subscription {
	now := s.now()
	var expires time.Time
	if t.ExpiresDate != nil {
		expires = *t.ExpiresDate
	} else {
		expires = time.UnixMilli(0).UTC()
	}
	var grace *time.Time
	if renewal != nil {
		grace = millis(renewal.GracePeriodExpiresDate)
	}
	if status == "" {
		switch {
		case t.RevocationDate != nil:
			status = enum.StoreTransactionStatusRevoked
		case expires.After(now):
			status = enum.StoreTransactionStatusActive
		case grace != nil && grace.After(now):
			status = enum.StoreTransactionStatusGrace
		default:
			status = enum.StoreTransactionStatusExpired
		}
	}
	purchased := now
	if t.PurchaseDate != nil {
		purchased = *t.PurchaseDate
	}
	original := t.OriginalTransactionID
	if original == "" {
		original = t.TransactionID
	}
	// 1 = will renew; without renewal info an active subscription is assumed to renew.
	autoRenew := status == enum.StoreTransactionStatusActive
	if renewal != nil && renewal.AutoRenewStatus != nil {
		autoRenew = *renewal.AutoRenewStatus == 1
	}
	sub := storeverify.Subscription{
		ProductID: t.ProductID, OriginalTransactionID: original, TransactionID: t.TransactionID,
		Environment: t.Environment, AccountToken: t.AppAccountToken, PurchasedAt: purchased, ExpiresAt: expires,
		AutoRenew: autoRenew, Status: status, RevokedAt: t.RevocationDate,
		IsTrial: t.OfferType == 1 && t.OfferDiscountType == "FREE_TRIAL",
	}
	if status == enum.StoreTransactionStatusGrace && grace != nil {
		sub.GraceExpiresAt = grace
	}
	if sub.RevokedAt == nil && status == enum.StoreTransactionStatusRevoked {
		sub.RevokedAt = &now
	}
	if o, ok := appleOfferType[t.OfferType]; ok {
		sub.OfferType = &o
	}
	payload := map[string]json.RawMessage{"transaction": t.Raw, "renewal": json.RawMessage("null")}
	if rawRenewal != nil {
		payload["renewal"] = rawRenewal
	}
	if payload["transaction"] == nil {
		payload["transaction"] = json.RawMessage("null")
	}
	sub.Payload, _ = json.Marshal(payload)
	return sub
}
