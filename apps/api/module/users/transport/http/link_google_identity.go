package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/module/users/biz"
)

// LinkGoogleIdentityInput is a Google id token.
type LinkGoogleIdentityInput struct {
	IDToken string `json:"idToken"`
}

func (h *Handler) registerLinkGoogleIdentity(api huma.API) {
	uc := biz.NewLinkGoogleIdentity(h.Store, h.Deps)
	huma.Register(api, h.operation(api, "linkGoogleIdentity", http.MethodPost, "/me/identities/google", "Link Google", true),
		func(ctx context.Context, in *struct{ Body LinkGoogleIdentityInput }) (*httpx.Output[IdentityOutputBody], error) {
			id, err := httpx.MemberID(ctx)
			if err != nil {
				return nil, err
			}
			i, err := uc.Run(ctx, id, in.Body.IDToken)
			return httpx.Wrap(IdentityOutputBody{Identity: memberIdentityOf(i)}, err)
		})
}
