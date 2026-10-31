package model

import (
	"net/http"
	"time"

	"api/common/apperror"
	"api/internal/enum"
)

// Errors of the subscriptions module (packages/core SubscriptionErrorCode).
var (
	ErrInvalidPurchase                 = apperror.New(http.StatusBadRequest, apperror.CodeInvalidPurchase, "")
	ErrUnknownProduct                  = apperror.New(http.StatusBadRequest, apperror.CodeUnknownProduct, "")
	ErrPurchaseBelongsToAnotherAccount = apperror.New(http.StatusConflict, apperror.CodePurchaseBelongsToAnotherAccount, "")
	ErrStoreUnavailable                = apperror.New(http.StatusServiceUnavailable, apperror.CodeStoreUnavailable, "")
	ErrStoreNotSupported               = apperror.New(http.StatusBadRequest, apperror.CodeStoreNotSupported, "")
	ErrPromoCodeInvalid                = apperror.New(http.StatusBadRequest, apperror.CodePromoCodeInvalid, "")
	ErrPromoCodeAlreadyRedeemed        = apperror.New(http.StatusConflict, apperror.CodePromoCodeAlreadyRedeemed, "")
	ErrTooManyAttempts                 = apperror.New(http.StatusTooManyRequests, apperror.CodeTooManyAttempts, "")
	ErrInviteCodeInvalid               = apperror.New(http.StatusBadRequest, apperror.CodeInviteCodeInvalid, "")
	ErrInviteAlreadyApplied            = apperror.New(http.StatusConflict, apperror.CodeInviteAlreadyApplied, "")
	ErrInviteWindowClosed              = apperror.New(http.StatusBadRequest, apperror.CodeInviteWindowClosed, "")
	ErrInviteSelf                      = apperror.New(http.StatusBadRequest, apperror.CodeInviteSelf, "")
	ErrInviteDeviceMatch               = apperror.New(http.StatusBadRequest, apperror.CodeInviteDeviceMatch, "")
	ErrNotFound                        = apperror.New(http.StatusNotFound, apperror.CodeNotFound, "")
)

// Domain events on pubsub, published after commit.
const (
	// TopicStarted is a member going from the free plan to a paid one.
	TopicStarted = "subscriptions.started"
	// TopicEnded is a member's last paid plan ending (expiry, refund or revoke); users sends a
	// passporting member home (DIS-115).
	TopicEnded = "subscriptions.ended"
)

// Lane is the queue lane of this module's jobs and listeners (ENG-476).
const Lane = "subscriptions"

// UserPurgedEvent is the part of users.purged this module reads.
type UserPurgedEvent struct {
	UserID string `json:"userId"`
}

// SubscriptionEvent is the payload of TopicStarted and TopicEnded.
type SubscriptionEvent struct {
	UserID string `json:"userId"`
	// Plan is the new plan (started) or the plan that ended (ended).
	Plan      enum.SubscriptionTier `json:"plan"`
	ProductID *string               `json:"productId"`
	Store     *string               `json:"store"`
}

// Jobs of the housekeeping lane and their schedules.
const (
	JobExpirySweep     = "subscriptions.expiry-sweep"
	JobReconcile       = "subscriptions.reconcile"
	JobReferralsSettle = "subscriptions.referrals-settle"
	// CronExpirySweep is SUB-15: every 15 minutes.
	CronExpirySweep = "*/15 * * * *"
	// CronReconcile is SUB-14: every 6 hours.
	CronReconcile = "0 */6 * * *"
	// CronReferralsSettle is SUB-33: hourly.
	CronReferralsSettle = "5 * * * *"
)

// Cache, locks and limits.
const (
	// EntitlementCacheTTL keeps a member's plan; every change drops it.
	EntitlementCacheTTL    = 5 * time.Minute
	EntitlementCachePrefix = "entitlements:"
	// CodeAttemptsLimit is SUB-29: failed promo / invite code attempts per member per hour.
	CodeAttemptsLimit  = 10
	CodeAttemptsWindow = time.Hour
	CodeAttemptsPrefix = "subscriptions:code-attempts:"
	// SweepBatch is how many past-due entitlements one sweep ends.
	SweepBatch = 500
	// ReconcilePage is the page of the SUB-14 reconciliation.
	ReconcilePage = 200
	// RestoreMax is how many transactions one restore re-verifies (SUB-10).
	RestoreMax = 20
	// ReferralStaleDays drops a referral whose invitee never finished onboarding.
	ReferralStaleDays = 60
	// PromoListMax is the admin promo code list size.
	PromoListMax = 200
)

// ManagementURL is SUB-16: where the "update your payment method" banner links.
var ManagementURL = map[enum.SubscriptionStore]string{
	enum.SubscriptionStoreAppStore:  "https://apps.apple.com/account/subscriptions",
	enum.SubscriptionStorePlayStore: "https://play.google.com/store/account/subscriptions",
}

// Admin audit vocabulary of promo codes.
const (
	AuditActionPromoCodeCreate    = "promo_code.create"
	AuditActionPromoCodeSetActive = "promo_code.set_active"
	AuditEntityPromoCode          = "PromoCode"
)
