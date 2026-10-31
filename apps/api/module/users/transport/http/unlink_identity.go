package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/module/users/biz"
)

func (h *Handler) registerUnlinkIdentity(api huma.API) {
	uc := biz.NewUnlinkIdentity(h.Store, h.Deps)
	huma.Register(api, h.operation(api, "unlinkIdentity", http.MethodDelete, "/me/identities/{id}", "Unlink a sign-in method", true),
		func(ctx context.Context, in *struct {
			ID string `path:"id" format:"uuid"`
		}) (*OkOutput, error) {
			id, err := httpx.MemberID(ctx)
			if err != nil {
				return nil, err
			}
			if err := uc.Run(ctx, id, in.ID); err != nil {
				return nil, err
			}
			out := &OkOutput{}
			out.Body.Ok = true
			return out, nil
		})
}
