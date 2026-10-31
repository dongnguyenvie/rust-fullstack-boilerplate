package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/internal/enum"
	"api/middleware"
	"api/module/admin/biz"
)

type createAccountBody struct {
	Email string        `json:"email" format:"email" maxLength:"254"`
	Role  enum.RoleName `json:"role" enum:"moderator,admin"`
}

// Invitation is the result of creating an account.
type Invitation struct {
	Account           Account `json:"account"`
	TemporaryPassword string  `json:"temporaryPassword" doc:"Shown once to the inviting admin; also mailed to the invitee"`
	InviteEmailQueued bool    `json:"inviteEmailQueued"`
}

func (h *Handler) registerAdminCreateAccount(api huma.API) {
	uc := biz.NewCreateAccount(h.Store, h.Deps)
	huma.Register(api, huma.Operation{
		OperationID: "adminCreateAccount", Method: http.MethodPost, Path: "/admin/accounts", Tags: []string{tagAccounts},
		Summary:       "Invite a staff member (admin:write)",
		Description:   "Creates the account with a temporary password (changed at the first sign-in) and mails it to the invitee; the inviting admin also gets it once.",
		DefaultStatus: http.StatusCreated, Security: middleware.AdminSecurity,
		Middlewares: h.permit(api, enum.PermissionKeyAdminWrite),
	}, func(ctx context.Context, in *struct{ Body createAccountBody }) (*httpx.Output[Invitation], error) {
		a, err := staff(ctx)
		if err != nil {
			return nil, err
		}
		inv, err := uc.Run(ctx, a, in.Body.Email, in.Body.Role)
		if err != nil {
			return nil, err
		}
		return httpx.Wrap(Invitation{
			Account: accountOf(inv.Account), TemporaryPassword: inv.TemporaryPassword, InviteEmailQueued: inv.InviteEmailQueued,
		}, nil)
	})
}
