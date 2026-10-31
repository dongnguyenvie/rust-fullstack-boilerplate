// Package http is the users operations: the member's own account, onboarding, identities and
// contact changes, deletion and restore, the data export and passport; one file per operation
// (ENG-355), and the wire shapes of the admin member detail.
package http

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"time"

	"github.com/danielgtaylor/huma/v2"

	"api/common/reqctx"
	"api/component/ratelimit"
	"api/middleware"
	authport "api/module/auth/port"
	"api/module/users/biz"
)

const tag = "users"

// Handler builds each operation's use case from the module's store and deps.
type Handler struct {
	Store  biz.Store
	Deps   biz.Deps
	Guards *middleware.Guards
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

func hashedIP(ctx context.Context) string {
	sum := sha256.Sum256([]byte(reqctx.ClientFrom(ctx).IP))
	return "ip:" + hex.EncodeToString(sum[:])
}

// operation describes a member operation; consent adds the current-consent check (ACC-27).
func (h *Handler) operation(api huma.API, id, method, path, summary string, consent bool) huma.Operation {
	mw := huma.Middlewares{h.Guards.MemberAuth(api)}
	if consent {
		mw = append(mw, authport.ConsentGuard(api, h.Deps.Accounts))
	}
	return huma.Operation{
		OperationID: id, Method: method, Path: path, Summary: summary, Tags: []string{tag},
		Middlewares: mw, Security: middleware.MemberSecurity,
	}
}

// Register adds the operations to the /v1 group.
func (h *Handler) Register(api huma.API) {
	h.registerMe(api)
	h.registerUpdateOnboarding(api)
	h.registerConfirmBirthday(api)
	h.registerUpdateLocation(api)
	h.registerCompleteOnboarding(api)
	h.registerUpdateLocale(api)

	h.registerMyIdentities(api)
	h.registerLinkGoogleIdentity(api)
	h.registerLinkFacebookIdentity(api)
	h.registerLinkAppleIdentity(api)
	h.registerUnlinkIdentity(api)

	h.registerRequestEmailChange(api)
	h.registerConfirmEmailChange(api)
	h.registerRequestPhoneChange(api)
	h.registerConfirmPhoneChange(api)

	h.registerMyDataExport(api)
	h.registerRequestDataExport(api)
	h.registerDownloadDataExport(api)

	h.registerDeleteAccount(api)
	h.registerRestoreAccount(api)

	h.registerSearchPlaces(api)
	h.registerMyPassport(api)
	h.registerSetPassportLocation(api)
	h.registerClearPassportLocation(api)
	// gen:operations
}

// restoreRule is the per-IP limit of restoreAccount.
func (h *Handler) restoreRule(api huma.API) func(huma.Context, func(huma.Context)) {
	return middleware.RateLimit(api, h.Deps.Limiter, middleware.RateRule{
		Key: "member.restoreAccount", Rule: ratelimit.Rule{Limit: 10, Window: 10 * time.Minute}, By: hashedIP,
	})
}
