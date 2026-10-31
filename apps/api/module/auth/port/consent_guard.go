package port

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/apperror"
	"api/common/reqctx"
)

// ConsentChecker answers whether the member accepted the current Terms and Privacy (ACC-27).
type ConsentChecker interface {
	HasCurrentConsent(ctx context.Context, userID string) (bool, error)
}

// ConsentGuard is the huma middleware of member operations that need the current consent; it
// runs after MemberAuth. Operations open before consent (consent, sign-out, delete account) skip it.
func ConsentGuard(api huma.API, c ConsentChecker) func(huma.Context, func(huma.Context)) {
	return func(ctx huma.Context, next func(huma.Context)) {
		m, ok := reqctx.MemberFrom(ctx.Context())
		if !ok {
			fail(api, ctx, apperror.Unauthenticated("member sign-in required"))
			return
		}
		has, err := c.HasCurrentConsent(ctx.Context(), m.UserID)
		if err != nil {
			fail(api, ctx, err)
			return
		}
		if !has {
			fail(api, ctx, apperror.New(http.StatusForbidden, apperror.CodeConsentRequired, "consent required"))
			return
		}
		next(ctx)
	}
}

func fail(api huma.API, ctx huma.Context, err error) {
	e := apperror.From(err)
	_ = huma.WriteErr(api, ctx, e.Status, e.Message, e)
}
