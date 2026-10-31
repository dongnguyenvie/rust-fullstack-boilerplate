package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/apperror"
	"api/common/httpx"
	"api/common/reqctx"
	"api/internal/enum"
	"api/middleware"
	"api/module/support/biz"
)

// AdminCloseSupportRequestInputBody is the request of adminCloseSupportRequest.
type AdminCloseSupportRequestInputBody struct {
	Note          string `json:"note,omitempty" maxLength:"2000"`
	ReplyToMember bool   `json:"replyToMember,omitempty" doc:"Email the note to the requester in their language; needs a note"`
}

type adminCloseSupportRequestInput struct {
	ID   string `path:"id" format:"uuid"`
	Body AdminCloseSupportRequestInputBody
}

func (h *Handler) registerAdminCloseSupportRequest(api huma.API) {
	uc := biz.NewCloseRequest(h.Store, h.Deps)
	huma.Register(api, huma.Operation{
		OperationID: "adminCloseSupportRequest", Method: http.MethodPost, Path: "/admin/support-requests/{id}/close",
		Summary: "Close a support request, optionally replying to the requester", Tags: []string{adminTag},
		Security: middleware.AdminSecurity, Middlewares: h.admin(api, enum.PermissionKeySupportReply),
	}, func(ctx context.Context, in *adminCloseSupportRequestInput) (*httpx.Output[AdminSupportRequestOutputBody], error) {
		a, ok := reqctx.AdminFrom(ctx)
		if !ok {
			return nil, apperror.Unauthenticated("admin sign-in required")
		}
		c := reqctx.ClientFrom(ctx)
		r, err := uc.Run(ctx, a.AdminID, biz.CloseInput{ID: in.ID, Note: in.Body.Note, ReplyToMember: in.Body.ReplyToMember},
			biz.Meta{IP: c.IP, UserAgent: c.UserAgent})
		if err != nil {
			return nil, err
		}
		return httpx.Wrap(AdminSupportRequestOutputBody{Request: requestOf(r)}, nil)
	})
}
