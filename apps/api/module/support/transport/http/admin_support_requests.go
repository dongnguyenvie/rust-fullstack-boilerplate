package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/common/paging"
	"api/internal/enum"
	"api/middleware"
	"api/module/support/biz"
)

// AdminSupportRequestsOutputBody is the response of adminSupportRequests.
type AdminSupportRequestsOutputBody struct {
	Data       []SupportRequest `json:"data"`
	PageInfo   paging.PageInfo  `json:"pageInfo"`
	TotalCount int              `json:"totalCount"`
}

type adminSupportRequestsInput struct {
	paging.Input
	Status   enum.SupportRequestStatus `query:"status" enum:"OPEN,CLOSED"`
	Category enum.SupportCategory      `query:"category" enum:"ACCOUNT,BILLING,SAFETY,BUG,FEEDBACK,OTHER"`
}

func (h *Handler) registerAdminSupportRequests(api huma.API) {
	uc := biz.NewListRequests(h.Store, h.Deps)
	huma.Register(api, huma.Operation{
		OperationID: "adminSupportRequests", Method: http.MethodGet, Path: "/admin/support-requests",
		Summary: "Support inbox: SAFETY first, then oldest first", Tags: []string{adminTag},
		Security: middleware.AdminSecurity, Middlewares: h.admin(api, enum.PermissionKeySupportRead),
	}, func(ctx context.Context, in *adminSupportRequestsInput) (*httpx.Output[AdminSupportRequestsOutputBody], error) {
		page, err := uc.Run(ctx, biz.ListFilter{Status: in.Status, Category: in.Category}, in.Input)
		if err != nil {
			return nil, err
		}
		body := AdminSupportRequestsOutputBody{
			Data: make([]SupportRequest, len(page.Rows)), PageInfo: page.PageInfo, TotalCount: page.TotalCount,
		}
		for i, r := range page.Rows {
			body.Data[i] = requestOf(r)
		}
		return httpx.Wrap(body, nil)
	})
}
