package http

import (
	"context"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/internal/enum"
	"api/module/moderation/biz"
)

// SanctionInput is the action of an ACTION decision (moderation.md Actions).
type SanctionInput struct {
	Type   enum.ModerationActionType `json:"type" enum:"WARN,SUSPEND,BAN,RESTORE,CLEAR_CONTENT"`
	Reason string                    `json:"reason" maxLength:"64" doc:"Reason key (MOD-16)"`
	Days   int                       `json:"days,omitempty" doc:"Suspension length, 1 to 90 days"`
	Field  enum.ClearableField       `json:"field,omitempty" enum:"BIO,JOB_TITLE,COMPANY,SCHOOL,PROMPTS"`
}

// ResolveReportInput closes a report (MOD-15, MOD-31).
type ResolveReportInput struct {
	ID   string `path:"id" format:"uuid"`
	Body struct {
		Decision      enum.ReportDecision `json:"decision" enum:"DISMISS,ACTION"`
		DismissReason enum.DismissReason  `json:"dismissReason,omitempty" enum:"NOT_A_VIOLATION,NO_ACTION"`
		Note          string              `json:"note" maxLength:"2000" doc:"At least 10 characters, internal (MOD-16)"`
		Action        *SanctionInput      `json:"action,omitempty"`
	}
}

// ReportItemOutput is the body of adminResolveReport.
type ReportItemOutput struct {
	Report ReportItem `json:"report"`
}

func (h *Handler) registerAdminResolveReport(api huma.API) {
	uc := biz.NewResolveReport(h.Store, h.Deps)
	huma.Register(api, h.adminOp(api, "adminResolveReport", post, "/admin/moderation/reports/{id}/resolve", "Dismisses a report, or takes a sanction and closes every open report on the target (MOD-15, MOD-31)", enum.PermissionKeyReportResolve),
		func(ctx context.Context, in *ResolveReportInput) (*httpx.Output[ReportItemOutput], error) {
			id, err := adminID(ctx)
			if err != nil {
				return nil, err
			}
			r := biz.ResolveReportInput{ReportID: in.ID, Decision: in.Body.Decision, DismissReason: in.Body.DismissReason, Note: in.Body.Note}
			if in.Body.Decision == enum.ReportDecisionAction && in.Body.Action != nil {
				a := in.Body.Action
				if err := grants(ctx, sanctionPermission[a.Type]); err != nil {
					return nil, err
				}
				r.Action = &biz.ActInput{Type: a.Type, Reason: a.Reason, Days: a.Days, Field: a.Field}
			}
			item, err := uc.Run(ctx, id, r)
			return httpx.Wrap(ReportItemOutput{Report: reportItemOf(item)}, err)
		})
}
