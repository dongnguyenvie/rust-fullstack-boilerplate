// Package http is the users operations: the member's own account, onboarding, identities and
// contact changes, deletion and restore, the data export and passport.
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
	"api/middleware"
	authport "api/module/auth/port"
	"api/module/users/biz"
)

const tag = "users"

// Handler holds what the operations call.
type Handler struct {
	svc     *biz.Service
	guards  *middleware.Guards
	consent authport.ConsentChecker
	limiter ratelimit.Limiter
}

// New returns the handler.
func New(svc *biz.Service, guards *middleware.Guards, consent authport.ConsentChecker, limiter ratelimit.Limiter) *Handler {
	return &Handler{svc: svc, guards: guards, consent: consent, limiter: limiter}
}

func clientMeta(ctx context.Context) authport.ClientMeta {
	c := reqctx.ClientFrom(ctx)
	ua, ip := c.UserAgent, c.IP
	if len(ua) > 300 {
		ua = ua[:300]
	}
	if ip == "" {
		ip = "unknown"
	}
	return authport.ClientMeta{IP: ip, UserAgent: ua}
}

func userID(ctx context.Context) string {
	m, _ := reqctx.MemberFrom(ctx)
	return m.UserID
}

func hashedIP(ctx context.Context) string {
	sum := sha256.Sum256([]byte(reqctx.ClientFrom(ctx).IP))
	return "ip:" + hex.EncodeToString(sum[:])
}

// member registers a member operation; consent adds the current-consent check (ACC-27).
func (h *Handler) member(api huma.API, id, method, path, summary string, consent bool) huma.Operation {
	mw := huma.Middlewares{h.guards.MemberAuth(api)}
	if consent {
		mw = append(mw, authport.ConsentGuard(api, h.consent))
	}
	return huma.Operation{
		OperationID: id, Method: method, Path: path, Summary: summary, Tags: []string{tag},
		Middlewares: mw, Security: middleware.MemberSecurity,
	}
}

// Register adds the operations to the /v1 group.
func (h *Handler) Register(api huma.API) {
	huma.Register(api, h.member(api, "me", http.MethodGet, "/me", "My account and onboarding status", true), h.me)
	huma.Register(api, h.member(api, "updateOnboarding", http.MethodPatch, "/me", "Save onboarding steps (name, gender, interested in)", true), h.updateOnboarding)
	huma.Register(api, h.member(api, "confirmBirthday", http.MethodPost, "/me/birthday", "Confirm the birthday (once; under 18 deletes the account)", true), h.confirmBirthday)
	huma.Register(api, h.member(api, "updateLocation", http.MethodPut, "/me/location", "Store the device location", true), h.updateLocation)
	huma.Register(api, h.member(api, "completeOnboarding", http.MethodPost, "/me/onboarding/complete", "Finish onboarding", true), h.completeOnboarding)
	huma.Register(api, h.member(api, "updateLocale", http.MethodPut, "/me/locale", "Set the language", true), h.updateLocale)

	huma.Register(api, h.member(api, "myIdentities", http.MethodGet, "/me/identities", "My sign-in methods", true), h.myIdentities)
	huma.Register(api, h.member(api, "linkGoogleIdentity", http.MethodPost, "/me/identities/google", "Link Google", true), h.linkGoogle)
	huma.Register(api, h.member(api, "linkFacebookIdentity", http.MethodPost, "/me/identities/facebook", "Link Facebook", true), h.linkFacebook)
	huma.Register(api, h.member(api, "linkAppleIdentity", http.MethodPost, "/me/identities/apple", "Link Apple", true), h.linkApple)
	huma.Register(api, h.member(api, "unlinkIdentity", http.MethodDelete, "/me/identities/{id}", "Unlink a sign-in method", true), h.unlinkIdentity)

	huma.Register(api, h.member(api, "requestEmailChange", http.MethodPost, "/me/email-change", "Send a code to a new email", true), h.requestEmailChange)
	huma.Register(api, h.member(api, "confirmEmailChange", http.MethodPost, "/me/email-change/confirm", "Confirm the new email", true), h.confirmEmailChange)
	huma.Register(api, h.member(api, "requestPhoneChange", http.MethodPost, "/me/phone-change", "Send a code to a new phone number", true), h.requestPhoneChange)
	huma.Register(api, h.member(api, "confirmPhoneChange", http.MethodPost, "/me/phone-change/confirm", "Confirm the new phone number", true), h.confirmPhoneChange)

	huma.Register(api, h.member(api, "myDataExport", http.MethodGet, "/me/data-exports/latest", "My latest data export", true), h.myDataExport)
	huma.Register(api, h.member(api, "requestDataExport", http.MethodPost, "/me/data-exports", "Ask for a copy of my data", true), h.requestDataExport)
	huma.Register(api, h.member(api, "downloadDataExport", http.MethodPost, "/me/data-exports/{id}/download", "A 5-minute download URL", true), h.downloadDataExport)

	// ACC-60: open before consent (ACC-27).
	huma.Register(api, h.member(api, "deleteAccount", http.MethodPost, "/me/deletion", "Delete my account", false), h.deleteAccount)

	restore := huma.Operation{
		OperationID: "restoreAccount", Method: http.MethodPost, Path: "/account-restores", Tags: []string{tag},
		Summary: "Restore a deleted account with the token of the sign-in error",
		Middlewares: huma.Middlewares{middleware.RateLimit(api, h.limiter, middleware.RateRule{
			Key: "member.restoreAccount", Rule: ratelimit.Rule{Limit: 10, Window: 10 * time.Minute}, By: hashedIP,
		})},
	}
	huma.Register(api, restore, h.restoreAccount)

	huma.Register(api, h.member(api, "searchPlaces", http.MethodGet, "/places", "Catalog cities for passport", true), h.searchPlaces)
	huma.Register(api, h.member(api, "myPassport", http.MethodGet, "/me/passport", "My passport", true), h.myPassport)
	huma.Register(api, h.member(api, "setPassportLocation", http.MethodPut, "/me/passport", "Swipe from a catalog city", true), h.setPassport)
	huma.Register(api, h.member(api, "clearPassport", http.MethodDelete, "/me/passport", "Back to my real location", true), h.clearPassport)

	// gen:operations
}

// OkOutput is a plain acknowledgement.
type OkOutput struct {
	Body struct {
		Ok bool `json:"ok"`
	}
}
