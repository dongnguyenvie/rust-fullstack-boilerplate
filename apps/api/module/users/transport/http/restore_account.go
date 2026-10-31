package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	authport "api/module/auth/port"
	"api/module/users/biz"
)

// RestoreAccountInput is the token of extra.restoreToken in the ACCOUNT_PENDING_DELETION error.
type RestoreAccountInput struct {
	RestoreToken string               `json:"restoreToken" maxLength:"128"`
	Device       authport.DeviceInput `json:"device"`
}

// RestoreAccountOutputBody is the new session.
type RestoreAccountOutputBody struct {
	Session authport.AuthPayload `json:"session"`
}

func (h *Handler) registerRestoreAccount(api huma.API) {
	uc := biz.NewRestoreAccount(h.Store, h.Deps)
	huma.Register(api, huma.Operation{
		OperationID: "restoreAccount", Method: http.MethodPost, Path: "/account-restores", Tags: []string{tag},
		Summary:     "Restore a deleted account with the token of the sign-in error",
		Middlewares: huma.Middlewares{h.restoreRule(api)},
	}, func(ctx context.Context, in *struct{ Body RestoreAccountInput }) (*httpx.Output[RestoreAccountOutputBody], error) {
		p, err := uc.Run(ctx, in.Body.RestoreToken, in.Body.Device, clientMeta(ctx))
		return httpx.Wrap(RestoreAccountOutputBody{Session: p}, err)
	})
}
