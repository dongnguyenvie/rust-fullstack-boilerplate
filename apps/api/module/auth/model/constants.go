package model

import (
	"strings"
	"time"
)

// OTP rules (packages/core OTP, ACC-1..11).
const (
	OTPCodeLength     = 6
	OTPTTL            = 10 * time.Minute
	OTPMaxAttempts    = 5
	OTPResendCooldown = 60 * time.Second
	OTPPerEmailPerDay = 10
	OTPPerIPPerHour   = 30
)

// SMS-pumping caps of phone OTP (ACC-153).
const (
	SMSNumberDailyCap  = 5
	SMSIPHourlyCap     = 10
	SMSIPDailyCap      = 30
	SMSPrefixHourlyCap = 60
	SMSPrefixDailyCap  = 300
	SMSCountryDailyCap = 2000
)

// Sessions and the account status.
const (
	// DeletionGraceDays is how long a deleted account can be restored (ACC-61, ACC-62).
	DeletionGraceDays = 30
	// RestoreTokenTTL is the lifetime of the token handed out with ACCOUNT_PENDING_DELETION (ACC-62).
	RestoreTokenTTL = 15 * time.Minute
	// ActiveCacheTTL is how long a "this session is live" answer is trusted; revocation drops it.
	ActiveCacheTTL = 60 * time.Second
	// ConsentCacheTTL caches a positive consent check.
	ConsentCacheTTL = 5 * time.Minute
	// LastActiveThrottle: users.last_active_at is written at most once per this per member (the admin.md activity metrics).
	LastActiveThrottle = 5 * time.Minute
)

// Public rate limits per IP of the unauthenticated operations.
const (
	PublicRateLimit        = 10
	PublicRefreshRateLimit = 100
	PublicRateWindow       = 10 * time.Minute
)

// Placeholder addresses: users.email is required and unique, so a phone-only member holds one
// (ACC-152) and a purged member another; neither is ever mailed.
const phoneEmailDomain = "@phone.invalid"

// PhoneUserEmail is the users.email of a member who signed up with a phone number.
func PhoneUserEmail(userID string) string { return "phone-" + userID + phoneEmailDomain }

// IsPhoneUserEmail reports a PhoneUserEmail placeholder.
func IsPhoneUserEmail(email string) bool { return strings.HasSuffix(email, phoneEmailDomain) }

// CanonicalEmail is the ban-list form of an address (ACC-73): lower case, no +tag, Gmail dots dropped.
func CanonicalEmail(raw string) string {
	local, domain, _ := strings.Cut(strings.ToLower(strings.TrimSpace(raw)), "@")
	name, _, _ := strings.Cut(local, "+")
	if domain == "gmail.com" || domain == "googlemail.com" {
		domain = "gmail.com"
		name = strings.ReplaceAll(name, ".", "")
	}
	return name + "@" + domain
}
