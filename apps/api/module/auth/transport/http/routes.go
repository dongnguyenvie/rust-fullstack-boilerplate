// Package http is the REST surface of the auth module (OTP and provider sign-in, sessions,
// consent, sign-out), one file per operation (ENG-355).
package http

import (
	"context"
	"crypto/sha256"
	"encoding/hex"

	"github.com/danielgtaylor/huma/v2"

	"api/common/apperror"
	"api/common/reqctx"
	"api/component/ratelimit"
	"api/middleware"
	"api/module/auth/biz"
	"api/module/auth/model"
	"api/module/auth/port"
)

const tag = "auth"

// Handler builds each operation's use case from the module's store and deps.
type Handler struct {
	Store  biz.Store
	Deps   biz.Deps
	Guards *middleware.Guards
}

// Register adds the operations to the /v1 group.
func (h *Handler) Register(api huma.API) {
	h.registerRequestEmailOtp(api)
	h.registerVerifyEmailOtp(api)
	h.registerRequestPhoneOtp(api)
	h.registerVerifyPhoneOtp(api)
	h.registerPhoneCountries(api)
	h.registerSignInWithGoogle(api)
	h.registerSignInWithFacebook(api)
	h.registerSignInWithApple(api)
	h.registerRefreshSession(api)
	h.registerAcceptConsent(api)
	h.registerSignOut(api)
	h.registerSignOutEverywhere(api)
	h.registerMySessions(api)
	h.registerRevokeSession(api)
	// gen:operations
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
	return huma.Middlewares{middleware.RateLimit(api, h.Deps.Limiter, middleware.RateRule{
		Key: "member." + op, Rule: ratelimit.Rule{Limit: limit, Window: model.PublicRateWindow}, By: hashedIP,
	})}
}

// member: a member session; withConsent adds the current-consent check (ACC-27).
func (h *Handler) member(api huma.API, withConsent bool) huma.Middlewares {
	m := huma.Middlewares{h.Guards.MemberAuth(api)}
	if withConsent {
		m = append(m, port.ConsentGuard(api, biz.NewHasCurrentConsent(h.Store, h.Deps)))
	}
	return m
}

func op(id, method, path, summary string) huma.Operation {
	return huma.Operation{OperationID: id, Method: method, Path: path, Summary: summary, Tags: []string{tag}}
}

func signInContext(ctx context.Context, consent *ConsentInput, device port.DeviceInput) biz.SignInContext {
	return biz.SignInContext{Consent: consent.versions(), Device: device, Meta: ClientMeta(ctx)}
}

// principal is the signed-in member with its session, which httpx.MemberID (the id alone) leaves out.
func principal(ctx context.Context) (reqctx.Member, error) {
	m, ok := reqctx.MemberFrom(ctx)
	if !ok {
		return reqctx.Member{}, apperror.Unauthenticated("member sign-in required")
	}
	return m, nil
}
