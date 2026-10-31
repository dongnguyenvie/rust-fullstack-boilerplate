package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/internal/enum"
	"api/module/auth/biz"
	"api/module/auth/model"
	"api/module/auth/port"
)

// SignInWithFacebookInput is a Graph access token (Android, web) or a Limited Login OIDC token
// (iOS, with the raw nonce passed to the login call).
type SignInWithFacebookInput struct {
	Token   string                 `json:"token" maxLength:"4096"`
	Kind    enum.FacebookTokenKind `json:"kind" enum:"ACCESS_TOKEN,LIMITED_LOGIN"`
	Nonce   string                 `json:"nonce,omitempty" maxLength:"128"`
	Consent *ConsentInput          `json:"consent,omitempty"`
	Device  port.DeviceInput       `json:"device"`
}

func (h *Handler) registerSignInWithFacebook(api huma.API) {
	uc := biz.NewSignInWithFacebook(h.Store, h.Deps)
	o := op("signInWithFacebook", http.MethodPost, "/auth/facebook", "Sign in with Facebook")
	o.Middlewares = h.public(api, o.OperationID, model.PublicRateLimit)
	huma.Register(api, o, func(ctx context.Context, in *struct{ Body SignInWithFacebookInput }) (*httpx.Output[SessionOutputBody], error) {
		b := in.Body
		p, err := uc.Run(ctx, b.Token, b.Kind, b.Nonce, signInContext(ctx, b.Consent, b.Device))
		return httpx.Wrap(sessionBodyOf(p), err)
	})
}
