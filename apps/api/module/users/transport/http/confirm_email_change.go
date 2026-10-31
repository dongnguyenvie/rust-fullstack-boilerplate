package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/module/users/biz"
)

// ConfirmCodeInput is the 6-digit code.
type ConfirmCodeInput struct {
	Code string `json:"code" pattern:"^\\s*\\d{6}\\s*$"`
}

// ConfirmEmailChangeOutputBody is the new email.
type ConfirmEmailChangeOutputBody struct {
	Email string `json:"email"`
}

func (h *Handler) registerConfirmEmailChange(api huma.API) {
	uc := biz.NewConfirmEmailChange(h.Store, h.Deps)
	huma.Register(api, h.operation(api, "confirmEmailChange", http.MethodPost, "/me/email-change/confirm", "Confirm the new email", true),
		func(ctx context.Context, in *struct{ Body ConfirmCodeInput }) (*httpx.Output[ConfirmEmailChangeOutputBody], error) {
			id, err := httpx.MemberID(ctx)
			if err != nil {
				return nil, err
			}
			email, err := uc.Run(ctx, id, in.Body.Code)
			return httpx.Wrap(ConfirmEmailChangeOutputBody{Email: email}, err)
		})
}
