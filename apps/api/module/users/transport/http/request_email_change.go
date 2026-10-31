package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/internal/enum"
	"api/module/users/biz"
)

// RequestEmailChangeInput is the new address; locale is the OTP mail's language (default: mine).
type RequestEmailChangeInput struct {
	NewEmail string       `json:"newEmail" maxLength:"320"`
	Locale   *enum.Locale `json:"locale,omitempty" enum:"en,vi"`
}

func (h *Handler) registerRequestEmailChange(api huma.API) {
	uc := biz.NewRequestEmailChange(h.Store, h.Deps)
	huma.Register(api, h.operation(api, "requestEmailChange", http.MethodPost, "/me/email-change", "Send a code to a new email", true),
		func(ctx context.Context, in *struct{ Body RequestEmailChangeInput }) (*httpx.Output[ContactChangeOutputBody], error) {
			id, err := httpx.MemberID(ctx)
			if err != nil {
				return nil, err
			}
			r, err := uc.Run(ctx, id, in.Body.NewEmail, in.Body.Locale, clientMeta(ctx).IP)
			return httpx.Wrap(contactChangeBodyOf(r), err)
		})
}
