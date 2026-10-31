package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/module/users/biz"
)

// LinkAppleIdentityInput is an Apple identity token.
type LinkAppleIdentityInput struct {
	IdentityToken     string `json:"identityToken"`
	RawNonce          string `json:"rawNonce"`
	AuthorizationCode string `json:"authorizationCode,omitempty" maxLength:"512"`
}

func (h *Handler) registerLinkAppleIdentity(api huma.API) {
	uc := biz.NewLinkAppleIdentity(h.Store, h.Deps)
	huma.Register(api, h.operation(api, "linkAppleIdentity", http.MethodPost, "/me/identities/apple", "Link Apple", true),
		func(ctx context.Context, in *struct{ Body LinkAppleIdentityInput }) (*httpx.Output[IdentityOutputBody], error) {
			id, err := httpx.MemberID(ctx)
			if err != nil {
				return nil, err
			}
			b := in.Body
			i, err := uc.Run(ctx, id, b.IdentityToken, b.RawNonce, b.AuthorizationCode)
			return httpx.Wrap(IdentityOutputBody{Identity: memberIdentityOf(i)}, err)
		})
}
