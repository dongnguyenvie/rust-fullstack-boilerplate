package auth

import (
	"context"

	"api/internal/enum"
	"api/module/auth/biz"
	"api/module/auth/port"
)

// accounts answers the users module from the auth use cases (port.Accounts). It sits here, not in
// port, because the port DTOs (AuthPayload, DeviceInput) are what biz imports from port.
type accounts struct {
	verifyGoogle       *biz.VerifyGoogle
	verifyApple        *biz.VerifyApple
	verifyFacebook     *biz.VerifyFacebook
	storeAppleGrant    *biz.StoreAppleGrant
	revokeAppleGrant   *biz.RevokeAppleGrant
	requestEmailOtp    *biz.RequestEmailOtp
	parsePhone         *biz.ParsePhone
	requestPhoneOtp    *biz.RequestPhoneOtp
	verifyOtp          *biz.VerifyOtp
	phoneChangedNotice *biz.SendPhoneChangedNotice
	consent            *biz.HasCurrentConsent
	startSession       *biz.StartSession
	revokeAll          *biz.RevokeAllSessions
	redeemRestore      *biz.RedeemRestoreToken
}

var _ port.Accounts = (*accounts)(nil)

func newAccounts(store biz.Store, d biz.Deps) *accounts {
	return &accounts{
		verifyGoogle: biz.NewVerifyGoogle(d), verifyApple: biz.NewVerifyApple(d), verifyFacebook: biz.NewVerifyFacebook(d),
		storeAppleGrant: biz.NewStoreAppleGrant(store, d), revokeAppleGrant: biz.NewRevokeAppleGrant(d),
		requestEmailOtp: biz.NewRequestEmailOtp(d), parsePhone: biz.NewParsePhone(d), requestPhoneOtp: biz.NewRequestPhoneOtp(d),
		verifyOtp: biz.NewVerifyOtp(d), phoneChangedNotice: biz.NewSendPhoneChangedNotice(d),
		consent: biz.NewHasCurrentConsent(store, d), startSession: biz.NewStartSession(store, d),
		revokeAll: biz.NewRevokeAllSessions(store, d), redeemRestore: biz.NewRedeemRestoreToken(d),
	}
}

func (a *accounts) VerifyGoogle(ctx context.Context, idToken string) (port.VerifiedIdentity, error) {
	return a.verifyGoogle.Run(ctx, idToken)
}

func (a *accounts) VerifyApple(ctx context.Context, identityToken, rawNonce string) (port.VerifiedIdentity, error) {
	return a.verifyApple.Run(ctx, identityToken, rawNonce)
}

func (a *accounts) VerifyFacebook(ctx context.Context, token string, kind enum.FacebookTokenKind, nonce string) (port.VerifiedIdentity, error) {
	return a.verifyFacebook.Run(ctx, token, kind, nonce)
}

func (a *accounts) StoreAppleGrant(ctx context.Context, subject, authorizationCode, clientID string) {
	a.storeAppleGrant.Run(ctx, subject, authorizationCode, clientID)
}

func (a *accounts) RevokeAppleGrant(ctx context.Context, refreshTokenEnc, clientID string) error {
	return a.revokeAppleGrant.Run(ctx, refreshTokenEnc, clientID)
}

func (a *accounts) RequestEmailOtp(ctx context.Context, email string, locale enum.Locale, ip string) (port.OtpChallenge, error) {
	return a.requestEmailOtp.Run(ctx, email, locale, ip)
}

func (a *accounts) ParsePhone(raw, country string) (port.ParsedPhone, error) {
	return a.parsePhone.Run(raw, country)
}

func (a *accounts) RequestPhoneOtp(ctx context.Context, phone port.ParsedPhone, locale enum.Locale, ip string) (port.OtpChallenge, error) {
	return a.requestPhoneOtp.Run(ctx, phone, locale, ip)
}

// VerifyEmailOtp checks an email challenge; a phone challenge answers OTP_EXPIRED (ACC-152).
func (a *accounts) VerifyEmailOtp(ctx context.Context, challengeID, code string) (string, error) {
	return a.verifyOtp.Email(ctx, challengeID, code)
}

// VerifyPhoneOtp checks a phone challenge; an email challenge answers OTP_EXPIRED (ACC-152).
func (a *accounts) VerifyPhoneOtp(ctx context.Context, challengeID, code string) (string, error) {
	return a.verifyOtp.Phone(ctx, challengeID, code)
}

func (a *accounts) SendPhoneChangedNotice(ctx context.Context, previousE164, newE164 string, locale enum.Locale) {
	a.phoneChangedNotice.Run(ctx, previousE164, newE164, locale)
}

func (a *accounts) HasCurrentConsent(ctx context.Context, userID string) (bool, error) {
	return a.consent.HasCurrentConsent(ctx, userID)
}

func (a *accounts) StartSession(ctx context.Context, userID string, device port.DeviceInput, meta port.ClientMeta) (port.AuthPayload, error) {
	return a.startSession.Run(ctx, userID, device, meta)
}

func (a *accounts) RevokeAllSessions(ctx context.Context, userID string) error {
	return a.revokeAll.Run(ctx, userID)
}

func (a *accounts) RedeemRestoreToken(ctx context.Context, token string) (string, bool, error) {
	return a.redeemRestore.Run(ctx, token)
}
