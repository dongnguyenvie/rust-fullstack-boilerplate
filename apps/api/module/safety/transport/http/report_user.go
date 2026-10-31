package http

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/internal/enum"
	"api/middleware"
	"api/module/safety/biz"
)

// ReportUserInput is SAF-9.
type ReportUserInput struct {
	UserID         string             `json:"userId" format:"uuid"`
	Reason         enum.ReportReason  `json:"reason" enum:"FAKE_PROFILE,INAPPROPRIATE_PHOTOS,INAPPROPRIATE_MESSAGES,HARASSMENT,SPAM_SCAM,UNDERAGE,OFFLINE_BEHAVIOR,OTHER"`
	Details        string             `json:"details,omitempty" maxLength:"500" doc:"Required for OTHER"`
	Context        enum.ReportContext `json:"context" enum:"PROFILE,CHAT,MATCH,PAST_CONTACT"`
	ConversationID string             `json:"conversationId,omitempty" format:"uuid"`
}

func (h *Handler) registerReportUser(api huma.API) {
	raise := biz.NewRaiseFlag(h.Store, h.Deps)
	uc := biz.NewReportUser(h.Store, raise, biz.NewAutoHide(h.Store, raise, h.Deps), h.Deps)
	huma.Register(api, huma.Operation{
		OperationID: "reportUser", Method: http.MethodPost, Path: "/safety/reports",
		Summary: "Reports a member and blocks them (SAF-9..17)", Tags: []string{tag},
		Security: middleware.MemberSecurity, Middlewares: huma.Middlewares{h.Guards.MemberAuth(api)},
	}, func(ctx context.Context, in *struct{ Body ReportUserInput }) (*httpx.Output[SafetyOKOutput], error) {
		id, err := httpx.MemberID(ctx)
		if err != nil {
			return nil, err
		}
		b := in.Body
		return httpx.Wrap(SafetyOKOutput{OK: true}, uc.Run(ctx, id, biz.ReportInput{
			UserID: b.UserID, Reason: b.Reason, Details: b.Details, Context: b.Context, ConversationID: b.ConversationID,
		}))
	})
}
