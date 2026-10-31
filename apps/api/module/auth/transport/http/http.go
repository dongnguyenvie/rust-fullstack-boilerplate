// Package http is the auth operations: OTP and provider sign-in, sessions, consent, sign-out.
package http

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"net/http"
	"time"

	"github.com/danielgtaylor/huma/v2"

	"api/common/reqctx"
	"api/component/ratelimit"
	"api/internal/enum"
	"api/middleware"
	"api/module/auth/biz"
	"api/module/auth/model"
	"api/module/auth/port"
)

const tag = "auth"

// Handler holds what the operations call.
type Handler struct {
	svc     *biz.Service
	guards  *middleware.Guards
	limiter ratelimit.Limiter
}

// New returns the handler.
func New(svc *biz.Service, guards *middleware.Guards, limiter ratelimit.Limiter) *Handler {
	return &Handler{svc: svc, guards: guards, limiter: limiter}
}

// ClientMeta is the client of the request, for sessions, consent rows and rate limits.
func ClientMeta(ctx context.Context) port.ClientMeta {
	c := reqctx.ClientFrom(ctx)
	ua := c.UserAgent
	if len(ua) > 300 {
		ua = ua[:300]
	}
	ip := c.IP
	if ip == "" {
		ip = "unknown"
	}
	return port.ClientMeta{IP: ip, UserAgent: ua}
}

func hashedIP(ctx context.Context) string {
	sum := sha256.Sum256([]byte(reqctx.ClientFrom(ctx).IP))
	return "ip:" + hex.EncodeToString(sum[:])
}

// public limits an unauthenticated operation per hashed client IP (10 per 10 minutes by default).
func (h *Handler) public(api huma.API, op string, limit int) huma.Middlewares {
	return huma.Middlewares{middleware.RateLimit(api, h.limiter, middleware.RateRule{
		Key: "member." + op, Rule: ratelimit.Rule{Limit: limit, Window: model.PublicRateWindow}, By: hashedIP,
	})}
}

// member: a member session; withConsent adds the current-consent check (ACC-27).
func (h *Handler) member(api huma.API, withConsent bool) huma.Middlewares {
	m := huma.Middlewares{h.guards.MemberAuth(api)}
	if withConsent {
		m = append(m, port.ConsentGuard(api, h.svc))
	}
	return m
}

func op(id, method, path, summary string) huma.Operation {
	return huma.Operation{OperationID: id, Method: method, Path: path, Summary: summary, Tags: []string{tag}}
}

// Register adds the operations to the /v1 group.
func (h *Handler) Register(api huma.API) {
	o := op("requestEmailOtp", http.MethodPost, "/auth/email-otp", "Email a sign-in code")
	o.Middlewares = h.public(api, o.OperationID, model.PublicRateLimit)
	huma.Register(api, o, h.requestEmailOtp)

	o = op("verifyEmailOtp", http.MethodPost, "/auth/email-otp/verify", "Sign in with an email code")
	o.Middlewares = h.public(api, o.OperationID, model.PublicRateLimit)
	huma.Register(api, o, h.verifyEmailOtp)

	o = op("requestPhoneOtp", http.MethodPost, "/auth/phone-otp", "Text a sign-in code")
	o.Middlewares = h.public(api, o.OperationID, model.PublicRateLimit)
	huma.Register(api, o, h.requestPhoneOtp)

	o = op("verifyPhoneOtp", http.MethodPost, "/auth/phone-otp/verify", "Sign in with an SMS code")
	o.Middlewares = h.public(api, o.OperationID, model.PublicRateLimit)
	huma.Register(api, o, h.verifyPhoneOtp)

	huma.Register(api, op("phoneCountries", http.MethodGet, "/auth/phone-countries", "Countries of the phone pickers"), h.phoneCountries)

	o = op("signInWithGoogle", http.MethodPost, "/auth/google", "Sign in with Google")
	o.Middlewares = h.public(api, o.OperationID, model.PublicRateLimit)
	huma.Register(api, o, h.signInWithGoogle)

	o = op("signInWithFacebook", http.MethodPost, "/auth/facebook", "Sign in with Facebook")
	o.Middlewares = h.public(api, o.OperationID, model.PublicRateLimit)
	huma.Register(api, o, h.signInWithFacebook)

	o = op("signInWithApple", http.MethodPost, "/auth/apple", "Sign in with Apple")
	o.Middlewares = h.public(api, o.OperationID, model.PublicRateLimit)
	huma.Register(api, o, h.signInWithApple)

	o = op("refreshSession", http.MethodPost, "/auth/sessions/refresh", "Rotate the refresh token")
	o.Middlewares = h.public(api, o.OperationID, model.PublicRefreshRateLimit)
	huma.Register(api, o, h.refreshSession)

	o = op("acceptConsent", http.MethodPost, "/auth/consent", "Accept the current Terms and Privacy")
	o.Middlewares, o.Security = h.member(api, false), middleware.MemberSecurity
	huma.Register(api, o, h.acceptConsent)

	o = op("signOut", http.MethodPost, "/auth/sign-out", "Sign out this device")
	o.Middlewares, o.Security = h.member(api, false), middleware.MemberSecurity
	huma.Register(api, o, h.signOut)

	o = op("signOutEverywhere", http.MethodPost, "/auth/sign-out-everywhere", "Sign out every device")
	o.Middlewares, o.Security = h.member(api, false), middleware.MemberSecurity
	huma.Register(api, o, h.signOutEverywhere)

	o = op("mySessions", http.MethodGet, "/auth/sessions", "My signed-in devices")
	o.Middlewares, o.Security = h.member(api, true), middleware.MemberSecurity
	huma.Register(api, o, h.mySessions)

	o = op("revokeSession", http.MethodDelete, "/auth/sessions/{id}", "Sign out one of my devices")
	o.Middlewares, o.Security = h.member(api, true), middleware.MemberSecurity
	huma.Register(api, o, h.revokeSession)

	// gen:operations
}

// Shared bodies.

// ConsentInput is the Terms and Privacy versions the member accepted.
type ConsentInput struct {
	TermsVersion   string `json:"termsVersion" maxLength:"32"`
	PrivacyVersion string `json:"privacyVersion" maxLength:"32"`
}

func (c *ConsentInput) versions() *biz.ConsentVersions {
	if c == nil {
		return nil
	}
	return &biz.ConsentVersions{TermsVersion: c.TermsVersion, PrivacyVersion: c.PrivacyVersion}
}

// OtpChallenge is an issued code.
type OtpChallenge struct {
	ChallengeID       string    `json:"challengeId"`
	ResendAvailableAt time.Time `json:"resendAvailableAt"`
}

func challenge(c port.OtpChallenge) OtpChallenge {
	return OtpChallenge{ChallengeID: c.ChallengeID, ResendAvailableAt: c.ResendAvailableAt}
}

// SessionOutput is a new or refreshed session.
type SessionOutput struct {
	Body struct {
		Session port.AuthPayload `json:"session"`
	}
}

func session(p port.AuthPayload, err error) (*SessionOutput, error) {
	if err != nil {
		return nil, err
	}
	out := &SessionOutput{}
	out.Body.Session = p
	return out, nil
}

// OkOutput is a plain acknowledgement.
type OkOutput struct {
	Body struct {
		Ok bool `json:"ok"`
	}
}

func ok(v bool, err error) (*OkOutput, error) {
	if err != nil {
		return nil, err
	}
	out := &OkOutput{}
	out.Body.Ok = v
	return out, nil
}

func signInContext(ctx context.Context, consent *ConsentInput, device port.DeviceInput) biz.SignInContext {
	return biz.SignInContext{Consent: consent.versions(), Device: device, Meta: ClientMeta(ctx)}
}

func memberOf(ctx context.Context) reqctx.Member {
	m, _ := reqctx.MemberFrom(ctx)
	return m
}

// Email OTP.

// RequestEmailOtpInput asks for an email code.
type RequestEmailOtpInput struct {
	Email  string      `json:"email" maxLength:"320"`
	Locale enum.Locale `json:"locale,omitempty" enum:"en,vi" default:"en"`
}

// RequestOtpOutput is the issued challenge.
type RequestOtpOutput struct {
	Body struct {
		Challenge OtpChallenge `json:"challenge"`
	}
}

func (h *Handler) requestEmailOtp(ctx context.Context, in *struct{ Body RequestEmailOtpInput }) (*RequestOtpOutput, error) {
	c, err := h.svc.RequestEmailOtp(ctx, in.Body.Email, in.Body.Locale, ClientMeta(ctx).IP)
	if err != nil {
		return nil, err
	}
	out := &RequestOtpOutput{}
	out.Body.Challenge = challenge(c)
	return out, nil
}

// VerifyOtpInput signs in with a code; consent is required when the code creates an account (ACC-25).
type VerifyOtpInput struct {
	ChallengeID string           `json:"challengeId" format:"uuid"`
	Code        string           `json:"code" maxLength:"16"`
	Consent     *ConsentInput    `json:"consent,omitempty"`
	Device      port.DeviceInput `json:"device"`
}

func (h *Handler) verifyEmailOtp(ctx context.Context, in *struct{ Body VerifyOtpInput }) (*SessionOutput, error) {
	b := in.Body
	return session(h.svc.VerifyEmailOtp(ctx, b.ChallengeID, b.Code, signInContext(ctx, b.Consent, b.Device)))
}

// Phone OTP.

// RequestPhoneOtpInput asks for an SMS code. Phone is international (`+84 912 345 678`) or
// national digits with country (ISO 3166-1 alpha-2 of the picked country).
type RequestPhoneOtpInput struct {
	Phone   string      `json:"phone" maxLength:"32"`
	Country string      `json:"country,omitempty" minLength:"2" maxLength:"2"`
	Locale  enum.Locale `json:"locale,omitempty" enum:"en,vi" default:"en"`
}

// RequestPhoneOtpOutput is the challenge and the number the code went to, in E.164 (ACC-152).
type RequestPhoneOtpOutput struct {
	Body struct {
		Challenge OtpChallenge `json:"challenge"`
		Phone     string       `json:"phone"`
	}
}

func (h *Handler) requestPhoneOtp(ctx context.Context, in *struct{ Body RequestPhoneOtpInput }) (*RequestPhoneOtpOutput, error) {
	phone, err := h.svc.ParsePhone(in.Body.Phone, in.Body.Country)
	if err != nil {
		return nil, err
	}
	c, err := h.svc.RequestPhoneOtp(ctx, phone, in.Body.Locale, ClientMeta(ctx).IP)
	if err != nil {
		return nil, err
	}
	out := &RequestPhoneOtpOutput{}
	out.Body.Challenge, out.Body.Phone = challenge(c), phone.E164
	return out, nil
}

func (h *Handler) verifyPhoneOtp(ctx context.Context, in *struct{ Body VerifyOtpInput }) (*SessionOutput, error) {
	b := in.Body
	return session(h.svc.VerifyPhoneOtp(ctx, b.ChallengeID, b.Code, signInContext(ctx, b.Consent, b.Device)))
}

// PhoneCountry is a country the pickers offer; dialCode has no `+`.
type PhoneCountry struct {
	Code     string `json:"code"`
	DialCode string `json:"dialCode"`
}

// PhoneCountriesOutput lists the allowed countries (ACC-151).
type PhoneCountriesOutput struct {
	Body struct {
		Countries []PhoneCountry `json:"countries"`
	}
}

func (h *Handler) phoneCountries(context.Context, *struct{}) (*PhoneCountriesOutput, error) {
	out := &PhoneCountriesOutput{}
	out.Body.Countries = []PhoneCountry{}
	for _, c := range h.svc.PhoneCountries() {
		out.Body.Countries = append(out.Body.Countries, PhoneCountry{Code: c.Code, DialCode: c.DialCode})
	}
	return out, nil
}

// Providers.

// SignInWithGoogleInput is a Google id token.
type SignInWithGoogleInput struct {
	IDToken string           `json:"idToken"`
	Consent *ConsentInput    `json:"consent,omitempty"`
	Device  port.DeviceInput `json:"device"`
}

func (h *Handler) signInWithGoogle(ctx context.Context, in *struct{ Body SignInWithGoogleInput }) (*SessionOutput, error) {
	b := in.Body
	return session(h.svc.SignInWithGoogle(ctx, b.IDToken, signInContext(ctx, b.Consent, b.Device)))
}

// SignInWithFacebookInput is a Graph access token (Android, web) or a Limited Login OIDC token
// (iOS, with the raw nonce passed to the login call).
type SignInWithFacebookInput struct {
	Token   string                 `json:"token" maxLength:"4096"`
	Kind    enum.FacebookTokenKind `json:"kind" enum:"ACCESS_TOKEN,LIMITED_LOGIN"`
	Nonce   string                 `json:"nonce,omitempty" maxLength:"128"`
	Consent *ConsentInput          `json:"consent,omitempty"`
	Device  port.DeviceInput       `json:"device"`
}

func (h *Handler) signInWithFacebook(ctx context.Context, in *struct{ Body SignInWithFacebookInput }) (*SessionOutput, error) {
	b := in.Body
	return session(h.svc.SignInWithFacebook(ctx, b.Token, b.Kind, b.Nonce, signInContext(ctx, b.Consent, b.Device)))
}

// AppleFullNameInput is the name Apple sends on the first sign-in only.
type AppleFullNameInput struct {
	GivenName  string `json:"givenName,omitempty" maxLength:"100"`
	FamilyName string `json:"familyName,omitempty" maxLength:"100"`
}

// SignInWithAppleInput is an Apple identity token. rawNonce is the un-hashed nonce (the token
// carries its SHA-256); authorizationCode is exchanged so the grant can be revoked (ACC-17).
type SignInWithAppleInput struct {
	IdentityToken     string              `json:"identityToken"`
	RawNonce          string              `json:"rawNonce"`
	FullName          *AppleFullNameInput `json:"fullName,omitempty"`
	AuthorizationCode string              `json:"authorizationCode,omitempty" maxLength:"512"`
	Consent           *ConsentInput       `json:"consent,omitempty"`
	Device            port.DeviceInput    `json:"device"`
}

func (h *Handler) signInWithApple(ctx context.Context, in *struct{ Body SignInWithAppleInput }) (*SessionOutput, error) {
	b := in.Body
	var given, family string
	if b.FullName != nil {
		given, family = b.FullName.GivenName, b.FullName.FamilyName
	}
	return session(h.svc.SignInWithApple(ctx, b.IdentityToken, b.RawNonce, given, family, b.AuthorizationCode,
		signInContext(ctx, b.Consent, b.Device)))
}

// Sessions.

// RefreshSessionInput rotates the refresh token of the device.
type RefreshSessionInput struct {
	RefreshToken string `json:"refreshToken"`
	DeviceID     string `json:"deviceId" format:"uuid"`
}

func (h *Handler) refreshSession(ctx context.Context, in *struct{ Body RefreshSessionInput }) (*SessionOutput, error) {
	return session(h.svc.RefreshSession(ctx, in.Body.RefreshToken, in.Body.DeviceID, ClientMeta(ctx)))
}

// AcceptConsentInput is the versions accepted; only the current ones are accepted.
type AcceptConsentInput struct {
	TermsVersion   string `json:"termsVersion" maxLength:"32"`
	PrivacyVersion string `json:"privacyVersion" maxLength:"32"`
}

func (h *Handler) acceptConsent(ctx context.Context, in *struct{ Body AcceptConsentInput }) (*OkOutput, error) {
	err := h.svc.AcceptConsent(ctx, memberOf(ctx).UserID,
		biz.ConsentVersions{TermsVersion: in.Body.TermsVersion, PrivacyVersion: in.Body.PrivacyVersion}, ClientMeta(ctx))
	return ok(err == nil, err)
}

func (h *Handler) signOut(ctx context.Context, _ *struct{}) (*OkOutput, error) {
	err := h.svc.SignOut(ctx, memberOf(ctx).SessionID)
	return ok(err == nil, err)
}

func (h *Handler) signOutEverywhere(ctx context.Context, _ *struct{}) (*OkOutput, error) {
	err := h.svc.SignOutEverywhere(ctx, memberOf(ctx).UserID)
	return ok(err == nil, err)
}

// MemberSession is one signed-in device.
type MemberSession struct {
	ID         string              `json:"id"`
	DeviceID   string              `json:"deviceId"`
	DeviceName *string             `json:"deviceName"`
	Platform   enum.DevicePlatform `json:"platform"`
	LastUsedAt time.Time           `json:"lastUsedAt"`
	CreatedAt  time.Time           `json:"createdAt"`
	IsCurrent  bool                `json:"isCurrent"`
}

// MySessionsOutput lists the live sessions, most recently used first.
type MySessionsOutput struct {
	Body struct {
		Sessions []MemberSession `json:"sessions"`
	}
}

func (h *Handler) mySessions(ctx context.Context, _ *struct{}) (*MySessionsOutput, error) {
	m := memberOf(ctx)
	rows, err := h.svc.MySessions(ctx, m.UserID, m.SessionID)
	if err != nil {
		return nil, err
	}
	out := &MySessionsOutput{}
	out.Body.Sessions = make([]MemberSession, len(rows))
	for i, r := range rows {
		out.Body.Sessions[i] = MemberSession{
			ID: r.ID, DeviceID: r.DeviceID, DeviceName: r.DeviceName, Platform: enum.DevicePlatform(r.Platform),
			LastUsedAt: r.LastUsedAt, CreatedAt: r.CreatedAt, IsCurrent: r.IsCurrent,
		}
	}
	return out, nil
}

func (h *Handler) revokeSession(ctx context.Context, in *struct {
	ID string `path:"id"`
}) (*OkOutput, error) {
	return ok(h.svc.RevokeSession(ctx, memberOf(ctx).UserID, in.ID))
}
