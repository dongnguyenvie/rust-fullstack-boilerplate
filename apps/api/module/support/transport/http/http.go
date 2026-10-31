// Package http is the REST operations of the support module.
package http

import (
	"context"
	nethttp "net/http"
	"strings"
	"time"

	"github.com/danielgtaylor/huma/v2"

	"api/common/apperror"
	"api/common/paging"
	"api/common/reqctx"
	"api/component/ratelimit"
	"api/component/tokenprovider"
	"api/internal/enum"
	"api/middleware"
	"api/module/support/biz"
	"api/module/support/model"
)

// Handler serves the support operations.
type Handler struct {
	Svc       *biz.Service
	Guards    *middleware.Guards
	Tokens    tokenprovider.Provider
	RateLimit ratelimit.Limiter
}

// SupportRequest is a support request as clients see it.
type SupportRequest struct {
	ID              string                    `json:"id"`
	UserID          *string                   `json:"userId"`
	Email           *string                   `json:"email"`
	AccountEmail    *string                   `json:"accountEmail" doc:"Admin only: the signed-in requester's account email"`
	MemberFirstName *string                   `json:"memberFirstName" doc:"Admin only"`
	Category        enum.SupportCategory      `json:"category" enum:"ACCOUNT,BILLING,SAFETY,BUG,FEEDBACK,OTHER"`
	Message         string                    `json:"message"`
	AppVersion      *string                   `json:"appVersion"`
	Platform        *string                   `json:"platform"`
	Locale          *string                   `json:"locale"`
	Status          enum.SupportRequestStatus `json:"status" enum:"OPEN,CLOSED"`
	AdminNote       *string                   `json:"adminNote"`
	AttachmentURL   *string                   `json:"attachmentUrl" doc:"Signed read URL of the screenshot (10 minutes)"`
	ClosedAt        *time.Time                `json:"closedAt"`
	CreatedAt       time.Time                 `json:"createdAt"`
}

func toRequest(r biz.Row) SupportRequest {
	return SupportRequest{
		ID: r.ID, UserID: r.UserID, Email: r.Email, AccountEmail: r.Member.Email, MemberFirstName: r.Member.FirstName,
		Category: r.Category, Message: r.Message, AppVersion: r.AppVersion, Platform: r.Platform, Locale: r.Locale,
		Status: r.Status, AdminNote: r.AdminNote, AttachmentURL: r.AttachmentURL, ClosedAt: r.ClosedAt, CreatedAt: r.CreatedAt,
	}
}

// SupportFile is a screenshot upload file.
type SupportFile struct {
	ID          string               `json:"id"`
	FeatureType enum.FileFeatureType `json:"featureType"`
	Status      enum.FileStatus      `json:"status"`
}

// SubmitSupportRequestInput is the input of submitSupportRequest.
type SubmitSupportRequestInput struct {
	Body struct {
		Category         enum.SupportCategory `json:"category" enum:"ACCOUNT,BILLING,SAFETY,BUG,FEEDBACK,OTHER"`
		Message          string               `json:"message" doc:"10 to 2000 characters after trimming"`
		Email            string               `json:"email,omitempty" maxLength:"254" doc:"Required when not signed in"`
		AppVersion       string               `json:"appVersion,omitempty" maxLength:"32"`
		Platform         enum.DevicePlatform  `json:"platform,omitempty" enum:"IOS,ANDROID,WEB"`
		Locale           string               `json:"locale,omitempty" enum:"en,vi"`
		AttachmentFileID string               `json:"attachmentFileId,omitempty" format:"uuid" doc:"A confirmed SUPPORT_SCREENSHOT upload of the signed-in member"`
	}
}

// SubmitSupportRequestOutput is the output of submitSupportRequest.
type SubmitSupportRequestOutput struct {
	Body struct {
		Request SupportRequest `json:"request"`
	}
}

// CreateSupportScreenshotUploadInput is the input of createSupportScreenshotUpload.
type CreateSupportScreenshotUploadInput struct {
	Body struct {
		Filename    string `json:"filename" minLength:"1" maxLength:"255"`
		ContentType string `json:"contentType" enum:"image/jpeg,image/png,image/webp,image/heic"`
		FileSize    int    `json:"fileSize" minimum:"1" maximum:"5242880" doc:"Bytes, at most 5 MB"`
	}
}

// CreateSupportScreenshotUploadOutput is the output of createSupportScreenshotUpload.
type CreateSupportScreenshotUploadOutput struct {
	Body struct {
		Upload struct {
			File      SupportFile `json:"file"`
			UploadURL string      `json:"uploadUrl"`
			ExpiresIn int         `json:"expiresIn"`
			ExpiresAt time.Time   `json:"expiresAt"`
		} `json:"upload"`
	}
}

// ConfirmSupportScreenshotUploadInput is the input of confirmSupportScreenshotUpload.
type ConfirmSupportScreenshotUploadInput struct {
	ID string `path:"id" format:"uuid"`
}

// ConfirmSupportScreenshotUploadOutput is the output of confirmSupportScreenshotUpload.
type ConfirmSupportScreenshotUploadOutput struct {
	Body struct {
		File SupportFile `json:"file"`
	}
}

// AdminSupportRequestsInput is the input of adminSupportRequests.
type AdminSupportRequestsInput struct {
	paging.Input
	Status   enum.SupportRequestStatus `query:"status" enum:"OPEN,CLOSED"`
	Category enum.SupportCategory      `query:"category" enum:"ACCOUNT,BILLING,SAFETY,BUG,FEEDBACK,OTHER"`
}

// AdminSupportRequestsOutput is the output of adminSupportRequests.
type AdminSupportRequestsOutput struct {
	Body struct {
		Data       []SupportRequest `json:"data"`
		PageInfo   paging.PageInfo  `json:"pageInfo"`
		TotalCount int              `json:"totalCount"`
	}
}

// AdminSupportRequestInput is the input of adminSupportRequest.
type AdminSupportRequestInput struct {
	ID string `path:"id" format:"uuid"`
}

// AdminSupportRequestOutput is the output of adminSupportRequest and adminCloseSupportRequest.
type AdminSupportRequestOutput struct {
	Body struct {
		Request SupportRequest `json:"request"`
	}
}

// AdminCloseSupportRequestInput is the input of adminCloseSupportRequest.
type AdminCloseSupportRequestInput struct {
	ID   string `path:"id" format:"uuid"`
	Body struct {
		Note          string `json:"note,omitempty" maxLength:"2000"`
		ReplyToMember bool   `json:"replyToMember,omitempty" doc:"Email the note to the requester in their language; needs a note"`
	}
}

func memberOf(ctx context.Context) (reqctx.Member, error) {
	m, ok := reqctx.MemberFrom(ctx)
	if !ok {
		return m, apperror.Unauthenticated("sign-in required")
	}
	return m, nil
}

// optionalMember sets the member when the request carries a valid access token and leaves the
// request anonymous otherwise (the website form).
func (h *Handler) optionalMember() func(huma.Context, func(huma.Context)) {
	return func(ctx huma.Context, next func(huma.Context)) {
		if hdr := ctx.Header("Authorization"); len(hdr) > 7 && strings.EqualFold(hdr[:7], "bearer ") {
			if c, err := h.Tokens.Parse(strings.TrimSpace(hdr[7:]), tokenprovider.AudienceMember); err == nil {
				ctx = huma.WithContext(ctx, reqctx.WithMember(ctx.Context(), reqctx.Member{UserID: c.Subject, SessionID: c.SessionID}))
			}
		}
		next(ctx)
	}
}

// Register adds the operations.
func (h *Handler) Register(api huma.API) {
	auth := huma.Middlewares{h.Guards.MemberAuth(api)}
	submit := huma.Middlewares{
		h.optionalMember(),
		middleware.RateLimit(api, h.RateLimit, middleware.RateRule{
			Key: "support.submit", Rule: ratelimit.Rule{Limit: model.SubmitLimit, Window: model.SubmitWindow},
		}),
	}
	admin := func(p enum.PermissionKey) huma.Middlewares {
		return huma.Middlewares{h.Guards.AdminAuth(api), middleware.RequirePermission(api, p)}
	}

	huma.Register(api, huma.Operation{
		OperationID: "submitSupportRequest", Method: nethttp.MethodPost, Path: "/support-requests",
		Summary: "Send a support or feedback request (signed in or anonymous)", Tags: []string{"support"},
		Middlewares: submit, DefaultStatus: nethttp.StatusCreated,
	}, func(ctx context.Context, in *SubmitSupportRequestInput) (*SubmitSupportRequestOutput, error) {
		userID := ""
		if m, ok := reqctx.MemberFrom(ctx); ok {
			userID = m.UserID
		}
		b := in.Body
		row, err := h.Svc.Submit(ctx, userID, biz.SubmitInput{
			Category: b.Category, Message: b.Message, Email: b.Email, AppVersion: b.AppVersion,
			Platform: b.Platform, Locale: b.Locale, AttachmentFileID: b.AttachmentFileID,
		})
		if err != nil {
			return nil, err
		}
		out := &SubmitSupportRequestOutput{}
		out.Body.Request = toRequest(row)
		return out, nil
	})

	huma.Register(api, huma.Operation{
		OperationID: "createSupportScreenshotUpload", Method: nethttp.MethodPost, Path: "/support-requests/screenshots",
		Summary: "Presign a private screenshot upload", Tags: []string{"support"}, Security: middleware.MemberSecurity,
		Middlewares: auth, DefaultStatus: nethttp.StatusCreated,
	}, func(ctx context.Context, in *CreateSupportScreenshotUploadInput) (*CreateSupportScreenshotUploadOutput, error) {
		m, err := memberOf(ctx)
		if err != nil {
			return nil, err
		}
		b := in.Body
		up, err := h.Svc.CreateScreenshotUpload(ctx, m.UserID, biz.ScreenshotUploadInput{
			Filename: b.Filename, ContentType: b.ContentType, FileSize: b.FileSize,
		})
		if err != nil {
			return nil, err
		}
		out := &CreateSupportScreenshotUploadOutput{}
		out.Body.Upload.File = SupportFile{ID: up.File.ID, FeatureType: up.File.FeatureType, Status: up.File.Status}
		out.Body.Upload.UploadURL, out.Body.Upload.ExpiresIn, out.Body.Upload.ExpiresAt = up.UploadURL, up.ExpiresIn, up.ExpiresAt
		return out, nil
	})

	huma.Register(api, huma.Operation{
		OperationID: "confirmSupportScreenshotUpload", Method: nethttp.MethodPost, Path: "/support-requests/screenshots/{id}/confirm",
		Summary: "Confirm the screenshot upload", Tags: []string{"support"}, Security: middleware.MemberSecurity, Middlewares: auth,
	}, func(ctx context.Context, in *ConfirmSupportScreenshotUploadInput) (*ConfirmSupportScreenshotUploadOutput, error) {
		m, err := memberOf(ctx)
		if err != nil {
			return nil, err
		}
		f, err := h.Svc.ConfirmScreenshotUpload(ctx, m.UserID, in.ID)
		if err != nil {
			return nil, err
		}
		out := &ConfirmSupportScreenshotUploadOutput{}
		out.Body.File = SupportFile{ID: f.ID, FeatureType: f.FeatureType, Status: f.Status}
		return out, nil
	})

	huma.Register(api, huma.Operation{
		OperationID: "adminSupportRequests", Method: nethttp.MethodGet, Path: "/admin/support-requests",
		Summary: "Support inbox: SAFETY first, then oldest first", Tags: []string{"admin-support"},
		Security: middleware.AdminSecurity, Middlewares: admin(enum.PermissionKeySupportRead),
	}, func(ctx context.Context, in *AdminSupportRequestsInput) (*AdminSupportRequestsOutput, error) {
		page, err := h.Svc.List(ctx, biz.ListFilter{Status: in.Status, Category: in.Category}, in.Input)
		if err != nil {
			return nil, err
		}
		out := &AdminSupportRequestsOutput{}
		out.Body.Data = make([]SupportRequest, len(page.Rows))
		for i, r := range page.Rows {
			out.Body.Data[i] = toRequest(r)
		}
		out.Body.PageInfo, out.Body.TotalCount = page.PageInfo, page.TotalCount
		return out, nil
	})

	huma.Register(api, huma.Operation{
		OperationID: "adminSupportRequest", Method: nethttp.MethodGet, Path: "/admin/support-requests/{id}",
		Summary: "One support request", Tags: []string{"admin-support"},
		Security: middleware.AdminSecurity, Middlewares: admin(enum.PermissionKeySupportRead),
	}, func(ctx context.Context, in *AdminSupportRequestInput) (*AdminSupportRequestOutput, error) {
		r, err := h.Svc.Get(ctx, in.ID)
		if err != nil {
			return nil, err
		}
		out := &AdminSupportRequestOutput{}
		out.Body.Request = toRequest(r)
		return out, nil
	})

	huma.Register(api, huma.Operation{
		OperationID: "adminCloseSupportRequest", Method: nethttp.MethodPost, Path: "/admin/support-requests/{id}/close",
		Summary: "Close a support request, optionally replying to the requester", Tags: []string{"admin-support"},
		Security: middleware.AdminSecurity, Middlewares: admin(enum.PermissionKeySupportReply),
	}, func(ctx context.Context, in *AdminCloseSupportRequestInput) (*AdminSupportRequestOutput, error) {
		a, ok := reqctx.AdminFrom(ctx)
		if !ok {
			return nil, apperror.Unauthenticated("admin sign-in required")
		}
		c := reqctx.ClientFrom(ctx)
		r, err := h.Svc.Close(ctx, a.AdminID, biz.CloseInput{ID: in.ID, Note: in.Body.Note, ReplyToMember: in.Body.ReplyToMember},
			biz.Meta{IP: c.IP, UserAgent: c.UserAgent})
		if err != nil {
			return nil, err
		}
		out := &AdminSupportRequestOutput{}
		out.Body.Request = toRequest(r)
		return out, nil
	})

	// gen:operations
}
