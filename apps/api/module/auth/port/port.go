// Package port is what other modules may import from auth: the DTOs of sign-in and sessions, the
// Accounts interface auth provides (internal/app hands the auth module to consumers) and the
// consent guard of member operations.
package port

import (
	"context"
	"time"

	"api/internal/enum"
)

// DeviceInput is the device a session belongs to.
type DeviceInput struct {
	DeviceID   string              `json:"deviceId" format:"uuid" doc:"UUID generated and persisted by the client"`
	Platform   enum.DevicePlatform `json:"platform" enum:"IOS,ANDROID,WEB"`
	DeviceName *string             `json:"deviceName,omitempty" maxLength:"120"`
	AppVersion *string             `json:"appVersion,omitempty" maxLength:"32"`
}

// ClientMeta is who sent the request (session rows, consent rows, rate limits).
type ClientMeta struct {
	IP        string
	UserAgent string
}

// AuthUser is the member of a session payload.
type AuthUser struct {
	ID     string            `json:"id"`
	Email  *string           `json:"email"`
	Name   *string           `json:"name"`
	Status enum.MemberStatus `json:"status"`
}

// AuthPayload is a new or refreshed session.
type AuthPayload struct {
	AccessToken          string    `json:"accessToken"`
	RefreshToken         string    `json:"refreshToken"`
	AccessTokenExpiresAt time.Time `json:"accessTokenExpiresAt"`
	User                 AuthUser  `json:"user"`
	IsNewUser            bool      `json:"isNewUser"`
	NeedsConsent         bool      `json:"needsConsent"`
}

// VerifiedIdentity is a checked Google, Apple or Facebook token (ACC-13).
type VerifiedIdentity struct {
	Subject       string
	Email         *string
	EmailVerified bool
	Name          *string
	// Audience is the Apple `aud` (bundle or services id), the client id for ACC-17.
	Audience string
}

// OtpChallenge is an issued one-time code.
type OtpChallenge struct {
	ChallengeID       string
	ResendAvailableAt time.Time
}

// ParsedPhone is a number typed by the member (ACC-150, ACC-151).
type ParsedPhone struct {
	// E164 is +84912345678.
	E164 string
	// Country is ISO 3166-1 alpha-2.
	Country string
	// Prefix is the calling code plus the first 4 national digits (ACC-153 limits).
	Prefix string
}

// BanListQuery is the identity values checked against the ban list (ACC-70, ACC-156).
type BanListQuery struct {
	// Email is canonical (ACC-73), or empty.
	Email string
	// Subject is `google:<sub>` / `apple:<sub>` / `facebook:<id>`, or empty.
	Subject string
	// Phone is E.164, or empty.
	Phone string
}

// Accounts is what the auth module offers the users module.
type Accounts interface {
	VerifyGoogle(ctx context.Context, idToken string) (VerifiedIdentity, error)
	VerifyApple(ctx context.Context, identityToken, rawNonce string) (VerifiedIdentity, error)
	VerifyFacebook(ctx context.Context, token string, kind enum.FacebookTokenKind, nonce string) (VerifiedIdentity, error)
	// StoreAppleGrant exchanges the sign-in authorization code (ACC-17); best effort.
	StoreAppleGrant(ctx context.Context, subject, authorizationCode, clientID string)
	// RevokeAppleGrant gives the grant back to Apple (ACC-63); an error asks for a retry.
	RevokeAppleGrant(ctx context.Context, refreshTokenEnc, clientID string) error

	RequestEmailOtp(ctx context.Context, email string, locale enum.Locale, ip string) (OtpChallenge, error)
	ParsePhone(raw, country string) (ParsedPhone, error)
	RequestPhoneOtp(ctx context.Context, phone ParsedPhone, locale enum.Locale, ip string) (OtpChallenge, error)
	// VerifyEmailOtp and VerifyPhoneOtp check the code of a challenge of their own kind (ACC-152),
	// burn it and return its subject; a challenge of the other kind answers OTP_EXPIRED.
	VerifyEmailOtp(ctx context.Context, challengeID, code string) (string, error)
	VerifyPhoneOtp(ctx context.Context, challengeID, code string) (string, error)
	// SendPhoneChangedNotice tells the old number its account moved (ACC-158); best effort.
	SendPhoneChangedNotice(ctx context.Context, previousE164, newE164 string, locale enum.Locale)

	HasCurrentConsent(ctx context.Context, userID string) (bool, error)
	// StartSession opens a session for a member (restore after deletion, ACC-62).
	StartSession(ctx context.Context, userID string, device DeviceInput, meta ClientMeta) (AuthPayload, error)
	// RevokeAllSessions ends every session of the member and drops the cached checks (ACC-39).
	RevokeAllSessions(ctx context.Context, userID string) error
	// RedeemRestoreToken returns the member id and burns the token; false when unknown or expired.
	RedeemRestoreToken(ctx context.Context, token string) (string, bool, error)
}

// AppealOffer is what an ACCOUNT_BANNED / ACCOUNT_SUSPENDED refusal carries (MOD-81).
type AppealOffer struct {
	// AppealStatus is NONE, PENDING, UPHELD, OVERTURNED or UNAVAILABLE.
	AppealStatus string
	// ReasonCategory is the sanction's reason key; nil when no member action is behind the refusal.
	ReasonCategory *string
	// AppealToken is single-use, 30 min; only with AppealStatus NONE.
	AppealToken *string
}
