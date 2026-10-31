package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/internal/enum"
	"api/module/users/biz"
)

// LinkFacebookIdentityInput is a Graph access token or a Limited Login token with its nonce.
type LinkFacebookIdentityInput struct {
	Token string                 `json:"token" maxLength:"4096"`
	Kind  enum.FacebookTokenKind `json:"kind" enum:"ACCESS_TOKEN,LIMITED_LOGIN"`
	Nonce string                 `json:"nonce,omitempty" maxLength:"128"`
}

func (h *Handler) registerLinkFacebookIdentity(api huma.API) {
	uc := biz.NewLinkFacebookIdentity(h.Store, h.Deps)
	huma.Register(api, h.operation(api, "linkFacebookIdentity", http.MethodPost, "/me/identities/facebook", "Link Facebook", true),
		func(ctx context.Context, in *struct{ Body LinkFacebookIdentityInput }) (*httpx.Output[IdentityOutputBody], error) {
			id, err := httpx.MemberID(ctx)
			if err != nil {
				return nil, err
			}
			b := in.Body
			i, err := uc.Run(ctx, id, b.Token, b.Kind, b.Nonce)
			return httpx.Wrap(IdentityOutputBody{Identity: memberIdentityOf(i)}, err)
		})
}
