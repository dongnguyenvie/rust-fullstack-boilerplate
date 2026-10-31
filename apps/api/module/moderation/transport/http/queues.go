package http

import (
	"context"

	"github.com/danielgtaylor/huma/v2"

	"api/common/paging"
	"api/internal/enum"
	"api/module/moderation/biz"
)

var claimPermission = map[enum.QueueItemType]enum.PermissionKey{
	enum.QueueItemTypePhoto:        enum.PermissionKeyPhotoReview,
	enum.QueueItemTypeReport:       enum.PermissionKeyReportResolve,
	enum.QueueItemTypeVerification: enum.PermissionKeyPhotoReview,
}

var sanctionPermission = map[enum.ModerationActionType]enum.PermissionKey{
	enum.ModerationActionTypeWarn:         enum.PermissionKeyUserWarn,
	enum.ModerationActionTypeSuspend:      enum.PermissionKeyUserSuspend,
	enum.ModerationActionTypeBan:          enum.PermissionKeyUserBan,
	enum.ModerationActionTypeRestore:      enum.PermissionKeyUserRestore,
	enum.ModerationActionTypeClearContent: enum.PermissionKeyUserWarn,
}

// ClaimInput is the body of adminClaimQueueItem and adminReleaseQueueItem (MOD-12).
type ClaimInput struct {
	Body struct {
		Type enum.QueueItemType `json:"type" enum:"PHOTO,REPORT,VERIFICATION"`
		ID   string             `json:"id" format:"uuid"`
	}
}

// ClaimOutput is the body of adminClaimQueueItem.
type ClaimOutput struct {
	Claim biz.Claim `json:"claim"`
}

// ReportQueueInput filters the report queue (MOD-92).
type ReportQueueInput struct {
	paging.Input
	Status enum.ReportStatus `query:"status" enum:"OPEN,IN_REVIEW,ACTIONED,DISMISSED" doc:"Omitted: open reports (OPEN and IN_REVIEW)"`
	Reason enum.ReportReason `query:"reason" enum:"FAKE_PROFILE,INAPPROPRIATE_PHOTOS,INAPPROPRIATE_MESSAGES,HARASSMENT,SPAM_SCAM,UNDERAGE,OFFLINE_BEHAVIOR,OTHER"`
}

// ReportQueueOutput is the body of adminReportQueue.
type ReportQueueOutput = paging.Page[biz.ReportItem]

// CountsOutput is the body of adminModerationQueueCounts.
type CountsOutput struct {
	Counts biz.QueueCounts `json:"counts"`
}

// ReportOutput is the body of adminReport.
type ReportOutput struct {
	Report biz.ReportDetail `json:"report"`
}

// ReportItemOutput is the body of adminResolveReport.
type ReportItemOutput struct {
	Report biz.ReportItem `json:"report"`
}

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

// FlagQueueInput filters the flag queue (MOD-39).
type FlagQueueInput struct {
	paging.Input
	Type enum.UserFlagType `query:"type" enum:"LIKE_EVERYONE,RATE_LIMITED,AUTO_HIDDEN,PHOTO_REJECTIONS,OFFENSIVE_MESSAGES"`
}

// FlagQueueOutput is the body of adminFlagQueue.
type FlagQueueOutput = paging.Page[biz.FlagItem]

// FlagOutput is the body of adminDismissFlag.
type FlagOutput struct {
	Flag biz.FlagItem `json:"flag"`
}

// PhotoQueueInput pages the photo queue.
type PhotoQueueInput struct{ paging.Input }

// PhotoQueueOutput is the body of adminPhotoQueue.
type PhotoQueueOutput = paging.Page[biz.PhotoItem]

// ReviewPhotoInput decides a queued screening (MOD-15).
type ReviewPhotoInput struct {
	ID   string `path:"id" format:"uuid"`
	Body struct {
		Decision enum.ModerationDecision `json:"decision" enum:"APPROVE,REJECT"`
		Reason   string                  `json:"reason,omitempty" maxLength:"64" doc:"Required to reject"`
	}
}

// PhotoItemOutput is the body of adminReviewPhoto.
type PhotoItemOutput struct {
	Item biz.PhotoItem `json:"item"`
}

func (h *Handler) registerQueues(api huma.API) {
	huma.Register(api, h.adminOp(api, "adminClaimQueueItem", post, "/admin/moderation/claims", "Takes or refreshes a 30-minute claim on a queue item (MOD-12)"),
		func(ctx context.Context, in *ClaimInput) (*output[ClaimOutput], error) {
			id, err := adminID(ctx)
			if err != nil {
				return nil, err
			}
			if err := grants(ctx, claimPermission[in.Body.Type]); err != nil {
				return nil, err
			}
			c, err := h.Svc.ClaimItem(ctx, id, in.Body.Type, in.Body.ID)
			return wrap(ClaimOutput{Claim: c}, err)
		})

	huma.Register(api, h.adminOp(api, "adminReleaseQueueItem", post, "/admin/moderation/claims/release", "Drops the caller's own claim"),
		func(ctx context.Context, in *ClaimInput) (*output[ModerationOKOutput], error) {
			id, err := adminID(ctx)
			if err != nil {
				return nil, err
			}
			return wrap(ModerationOKOutput{OK: true}, h.Svc.ReleaseItem(ctx, id, in.Body.Type, in.Body.ID))
		})

	huma.Register(api, h.adminOp(api, "adminReportQueue", get, "/admin/moderation/reports", "Reports by priority, target auto-hide and open-report count (MOD-31)", enum.PermissionKeyReportRead),
		func(ctx context.Context, in *ReportQueueInput) (*output[ReportQueueOutput], error) {
			return wrap(h.Svc.ReportQueue(ctx, in.Status, string(in.Reason), in.Input))
		})

	huma.Register(api, h.adminOp(api, "adminModerationQueueCounts", get, "/admin/moderation/counts", "Queue counts for the admin home (MOD-92); any admin"),
		func(ctx context.Context, _ *struct{}) (*output[CountsOutput], error) {
			id, err := adminID(ctx)
			if err != nil {
				return nil, err
			}
			c, err := h.Svc.QueueCounts(ctx, id)
			return wrap(CountsOutput{Counts: c}, err)
		})

	huma.Register(api, h.adminOp(api, "adminReport", get, "/admin/moderation/reports/{id}", "A report with its evidence; logs evidence.view (MOD-14, MOD-27)", enum.PermissionKeyReportRead),
		func(ctx context.Context, in *idPath) (*output[ReportOutput], error) {
			id, err := adminID(ctx)
			if err != nil {
				return nil, err
			}
			canEvidence := grants(ctx, enum.PermissionKeyEvidenceRead) == nil
			r, err := h.Svc.Report(ctx, id, in.ID, canEvidence)
			return wrap(ReportOutput{Report: r}, err)
		})

	huma.Register(api, h.adminOp(api, "adminResolveReport", post, "/admin/moderation/reports/{id}/resolve", "Dismisses a report, or takes a sanction and closes every open report on the target (MOD-15, MOD-31)", enum.PermissionKeyReportResolve),
		func(ctx context.Context, in *ResolveReportInput) (*output[ReportItemOutput], error) {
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
			item, err := h.Svc.ResolveReport(ctx, id, r)
			return wrap(ReportItemOutput{Report: item}, err)
		})

	huma.Register(api, h.adminOp(api, "adminFlagQueue", get, "/admin/moderation/flags", "Unresolved automatic flags, urgent first (MOD-39)", enum.PermissionKeyFlagReview),
		func(ctx context.Context, in *FlagQueueInput) (*output[FlagQueueOutput], error) {
			return wrap(h.Svc.FlagQueue(ctx, in.Type, in.Input))
		})

	huma.Register(api, h.adminOp(api, "adminDismissFlag", post, "/admin/moderation/flags/{id}/dismiss", "Closes one open flag; dismissing AUTO_HIDDEN lifts the hide (MOD-39)", enum.PermissionKeyFlagReview),
		func(ctx context.Context, in *idPath) (*output[FlagOutput], error) {
			id, err := adminID(ctx)
			if err != nil {
				return nil, err
			}
			f, err := h.Svc.DismissFlag(ctx, id, in.ID)
			return wrap(FlagOutput{Flag: f}, err)
		})

	huma.Register(api, h.adminOp(api, "adminPhotoQueue", get, "/admin/moderation/photos", "Screenings that need a moderator: urgent first, then oldest (MOD-13, MOD-74)", enum.PermissionKeyPhotoReview),
		func(ctx context.Context, in *PhotoQueueInput) (*output[PhotoQueueOutput], error) {
			return wrap(h.Svc.PhotoQueue(ctx, in.Input))
		})

	huma.Register(api, h.adminOp(api, "adminReviewPhoto", post, "/admin/moderation/photos/{id}/review", "Approves or rejects a queued photo or video (MOD-15)", enum.PermissionKeyPhotoReview),
		func(ctx context.Context, in *ReviewPhotoInput) (*output[PhotoItemOutput], error) {
			id, err := adminID(ctx)
			if err != nil {
				return nil, err
			}
			item, err := h.Svc.ReviewPhoto(ctx, id, in.ID, in.Body.Decision, in.Body.Reason)
			return wrap(PhotoItemOutput{Item: item}, err)
		})
}
