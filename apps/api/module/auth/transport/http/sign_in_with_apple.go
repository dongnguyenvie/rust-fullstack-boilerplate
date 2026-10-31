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

func (h *Handler) registerSignInWithApple(api huma.API) {
	uc := biz.NewSignInWithApple(h.Store, h.Deps)
	o := op("signInWithApple", http.MethodPost, "/auth/apple", "Sign in with Apple")
	o.Middlewares = h.public(api, o.OperationID, model.PublicRateLimit)
	huma.Register(api, o, func(ctx context.Context, in *struct{ Body SignInWithAppleInput }) (*httpx.Output[SessionOutputBody], error) {
		b := in.Body
		var given, family string
		if b.FullName != nil {
			given, family = b.FullName.GivenName, b.FullName.FamilyName
		}
		p, err := uc.Run(ctx, b.IdentityToken, b.RawNonce, given, family, b.AuthorizationCode, signInContext(ctx, b.Consent, b.Device))
		return httpx.Wrap(sessionBodyOf(p), err)
	})
}
