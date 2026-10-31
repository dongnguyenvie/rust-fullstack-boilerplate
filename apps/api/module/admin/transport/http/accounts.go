package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/reqctx"
	"api/internal/enum"
	"api/middleware"
	"api/module/admin/biz"
)

type accountsOutput struct {
	Accounts []biz.Account `json:"accounts"`
}

type createAccountBody struct {
	Email string        `json:"email" format:"email" maxLength:"254"`
	Role  enum.RoleName `json:"role" enum:"moderator,admin"`
}

type setRoleBody struct {
	Role enum.RoleName `json:"role" enum:"moderator,admin"`
}

type accountPath struct {
	ID string `path:"id" format:"uuid"`
}

// setRoleInput declares the id path parameter itself: huma does not read path parameters promoted
// from an embedded unexported struct, so the document would lack them.
type setRoleInput struct {
	ID   string `path:"id" format:"uuid"`
	Body setRoleBody
}

func (h *Handler) registerAccounts(api huma.API) {
	perm := h.permit(api, enum.PermissionKeyAdminWrite)

	huma.Register(api, huma.Operation{
		OperationID: "adminAccounts", Method: http.MethodGet, Path: "/admin/accounts", Tags: []string{tagAccounts},
		Summary: "List staff accounts (admin:write)", Security: middleware.AdminSecurity, Middlewares: perm,
	}, func(ctx context.Context, _ *struct{}) (*output[accountsOutput], error) {
		list, err := h.Accounts.List(ctx)
		return wrap(accountsOutput{Accounts: list}, err)
	})

	huma.Register(api, huma.Operation{
		OperationID: "adminCreateAccount", Method: http.MethodPost, Path: "/admin/accounts", Tags: []string{tagAccounts},
		Summary:       "Invite a staff member (admin:write)",
		Description:   "Creates the account with a temporary password (changed at the first sign-in) and mails it to the invitee; the inviting admin also gets it once.",
		DefaultStatus: http.StatusCreated, Security: middleware.AdminSecurity, Middlewares: perm,
	}, func(ctx context.Context, in *struct{ Body createAccountBody }) (*output[biz.Invitation], error) {
		a, err := admin(ctx)
		if err != nil {
			return nil, err
		}
		return wrap(h.Accounts.Create(ctx, a, in.Body.Email, in.Body.Role))
	})

	huma.Register(api, huma.Operation{
		OperationID: "adminSetAccountRole", Method: http.MethodPut, Path: "/admin/accounts/{id}/role", Tags: []string{tagAccounts},
		Summary:     "Change a role (admin:write); nobody changes their own, the last admin stays an admin",
		Security:    middleware.AdminSecurity,
		Middlewares: perm,
	}, func(ctx context.Context, in *setRoleInput) (*output[biz.Account], error) {
		a, err := admin(ctx)
		if err != nil {
			return nil, err
		}
		return wrap(h.Accounts.SetRole(ctx, a, in.ID, in.Body.Role))
	})

	command := func(id, path, summary string, run func(context.Context, *biz.Accounts, reqctx.Admin, string) (biz.Account, error)) {
		huma.Register(api, huma.Operation{
			OperationID: id, Method: http.MethodPost, Path: path, Tags: []string{tagAccounts},
			Summary: summary + " (admin:write)", Security: middleware.AdminSecurity, Middlewares: perm,
		}, func(ctx context.Context, in *accountPath) (*output[biz.Account], error) {
			a, err := admin(ctx)
			if err != nil {
				return nil, err
			}
			return wrap(run(ctx, h.Accounts, a, in.ID))
		})
	}
	command("adminDisableAccount", "/admin/accounts/{id}/disable", "Disable an account and end its sessions",
		func(ctx context.Context, s *biz.Accounts, actor reqctx.Admin, id string) (biz.Account, error) {
			return s.Disable(ctx, actor, id)
		})
	command("adminEnableAccount", "/admin/accounts/{id}/enable", "Enable an account and clear its lock",
		func(ctx context.Context, s *biz.Accounts, actor reqctx.Admin, id string) (biz.Account, error) {
			return s.Enable(ctx, actor, id)
		})
	command("adminResetTotp", "/admin/accounts/{id}/reset-totp", "Reset the authenticator: the admin enrols again at the next sign-in",
		func(ctx context.Context, s *biz.Accounts, actor reqctx.Admin, id string) (biz.Account, error) {
			return s.ResetTotp(ctx, actor, id)
		})
}
