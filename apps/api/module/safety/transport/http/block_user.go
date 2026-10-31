package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/middleware"
	"api/module/safety/biz"
)

// BlockUserInput is SAF-1.
type BlockUserInput struct {
	UserID string `json:"userId" format:"uuid"`
}

func (h *Handler) registerBlockUser(api huma.API) {
	uc := biz.NewBlockUser(h.Store, h.Deps)
	huma.Register(api, huma.Operation{
		OperationID: "blockUser", Method: http.MethodPost, Path: "/safety/blocks",
		Summary: "Blocks a member; idempotent, no unblock (SAF-1..7)", Tags: []string{tag},
		Security: middleware.MemberSecurity, Middlewares: huma.Middlewares{h.Guards.MemberAuth(api)},
	}, func(ctx context.Context, in *struct{ Body BlockUserInput }) (*httpx.Output[SafetyOKOutput], error) {
		id, err := httpx.MemberID(ctx)
		if err != nil {
			return nil, err
		}
		return httpx.Wrap(SafetyOKOutput{OK: true}, uc.Run(ctx, id, in.Body.UserID))
	})
}
