package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/module/auth/biz"
	"api/module/auth/model"
	"api/module/auth/port"
)

// SignInWithGoogleInput is a Google id token.
type SignInWithGoogleInput struct {
	IDToken string           `json:"idToken"`
	Consent *ConsentInput    `json:"consent,omitempty"`
	Device  port.DeviceInput `json:"device"`
}

func (h *Handler) registerSignInWithGoogle(api huma.API) {
	uc := biz.NewSignInWithGoogle(h.Store, h.Deps)
	o := op("signInWithGoogle", http.MethodPost, "/auth/google", "Sign in with Google")
	o.Middlewares = h.public(api, o.OperationID, model.PublicRateLimit)
	huma.Register(api, o, func(ctx context.Context, in *struct{ Body SignInWithGoogleInput }) (*httpx.Output[SessionOutputBody], error) {
		b := in.Body
		p, err := uc.Run(ctx, b.IDToken, signInContext(ctx, b.Consent, b.Device))
		return httpx.Wrap(sessionBodyOf(p), err)
	})
}
