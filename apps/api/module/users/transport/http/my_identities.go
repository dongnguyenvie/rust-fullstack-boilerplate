package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/module/users/biz"
)

// MyIdentitiesOutputBody lists the sign-in methods, oldest first.
type MyIdentitiesOutputBody struct {
	Identities []MemberIdentity `json:"identities"`
}

func (h *Handler) registerMyIdentities(api huma.API) {
	uc := biz.NewMyIdentities(h.Deps)
	huma.Register(api, h.operation(api, "myIdentities", http.MethodGet, "/me/identities", "My sign-in methods", true),
		func(ctx context.Context, _ *struct{}) (*httpx.Output[MyIdentitiesOutputBody], error) {
			id, err := httpx.MemberID(ctx)
			if err != nil {
				return nil, err
			}
			rows, err := uc.Run(ctx, id)
			out := make([]MemberIdentity, len(rows))
			for i, r := range rows {
				out[i] = memberIdentityOf(r)
			}
			return httpx.Wrap(MyIdentitiesOutputBody{Identities: out}, err)
		})
}
