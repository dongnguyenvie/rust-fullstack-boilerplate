package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/common/reqctx"
	"api/component/ratelimit"
	"api/internal/enum"
	"api/middleware"
	"api/module/support/biz"
	"api/module/support/model"
)

// SubmitSupportRequestInputBody is the request of submitSupportRequest.
type SubmitSupportRequestInputBody struct {
	Category         enum.SupportCategory `json:"category" enum:"ACCOUNT,BILLING,SAFETY,BUG,FEEDBACK,OTHER"`
	Message          string               `json:"message" doc:"10 to 2000 characters after trimming"`
	Email            string               `json:"email,omitempty" maxLength:"254" doc:"Required when not signed in"`
	AppVersion       string               `json:"appVersion,omitempty" maxLength:"32"`
	Platform         enum.DevicePlatform  `json:"platform,omitempty" enum:"IOS,ANDROID,WEB"`
	Locale           string               `json:"locale,omitempty" enum:"en,vi"`
	AttachmentFileID string               `json:"attachmentFileId,omitempty" format:"uuid" doc:"A confirmed SUPPORT_SCREENSHOT upload of the signed-in member"`
}

type submitSupportRequestInput struct {
	Body SubmitSupportRequestInputBody
}

func (h *Handler) registerSubmitSupportRequest(api huma.API) {
	uc := biz.NewSubmitRequest(h.Store, h.Deps)
	huma.Register(api, huma.Operation{
		OperationID: "submitSupportRequest", Method: http.MethodPost, Path: "/support-requests",
		Summary: "Send a support or feedback request (signed in or anonymous)", Tags: []string{tag},
		Middlewares: huma.Middlewares{
			h.optionalMember(),
			middleware.RateLimit(api, h.RateLimit, middleware.RateRule{
				Key: "support.submit", Rule: ratelimit.Rule{Limit: model.SubmitLimit, Window: model.SubmitWindow},
			}),
		},
		DefaultStatus: http.StatusCreated,
	}, func(ctx context.Context, in *submitSupportRequestInput) (*httpx.Output[SubmitSupportRequestOutputBody], error) {
		userID := ""
		if m, ok := reqctx.MemberFrom(ctx); ok {
			userID = m.UserID
		}
		b := in.Body
		row, err := uc.Run(ctx, userID, biz.SubmitInput{
			Category: b.Category, Message: b.Message, Email: b.Email, AppVersion: b.AppVersion,
			Platform: b.Platform, Locale: b.Locale, AttachmentFileID: b.AttachmentFileID,
		})
		if err != nil {
			return nil, err
		}
		return httpx.Wrap(SubmitSupportRequestOutputBody{Request: requestOf(row)}, nil)
	})
}
