package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/common/paging"
	"api/internal/enum"
	"api/middleware"
	"api/module/admin/biz"
	"api/module/admin/port"
)

type usersInput struct {
	paging.Input
	Query         string                `query:"query" maxLength:"254" doc:"Member id, first name (prefix), email or Google/Apple subject (the last two need user:read_private)"`
	Status        enum.MemberStatus     `query:"status" enum:"ONBOARDING,ACTIVE,PAUSED,HIDDEN,SUSPENDED,BANNED,DELETED"`
	Tier          enum.SubscriptionTier `query:"tier" enum:"FREE,PLUS,GOLD,PLATINUM"`
	Flagged       string                `query:"flagged" enum:"true,false" doc:"Has an unresolved automatic flag"`
	HasOpenReport string                `query:"hasOpenReport" enum:"true,false"`
}

func (h *Handler) registerAdminUsers(api huma.API) {
	uc := biz.NewSearchUsers(h.Deps)
	huma.Register(api, huma.Operation{
		OperationID: "adminUsers", Method: http.MethodGet, Path: "/admin/users", Tags: []string{tagUsers},
		Summary:     "Search members (user:read); the email is masked without user:read_private",
		Security:    middleware.AdminSecurity,
		Middlewares: h.permit(api, enum.PermissionKeyUserRead),
	}, func(ctx context.Context, in *usersInput) (*httpx.Output[paging.Page[port.UserListItem]], error) {
		a, err := staff(ctx)
		if err != nil {
			return nil, err
		}
		return httpx.Wrap(uc.Run(ctx, a, port.UserSearch{
			Query: in.Query, Status: in.Status, Tier: in.Tier, Flagged: flag(in.Flagged),
			HasOpenReport: flag(in.HasOpenReport), Page: in.Input,
		}))
	})
}

// flag reads an optional boolean query parameter (huma has no pointer parameters).
func flag(v string) *bool {
	if v == "" {
		return nil
	}
	b := v == "true"
	return &b
}
