package http

import (
	"context"

	"github.com/danielgtaylor/huma/v2"

	"api/common/paging"
	"api/internal/enum"
	"api/module/moderation/biz"
)

// ModerateUserInput is a sanction or content action taken from the user page (moderation.md Actions).
type ModerateUserInput struct {
	UserID string `path:"userId" format:"uuid"`
	Body   struct {
		Type   enum.ModerationActionType `json:"type" enum:"WARN,SUSPEND,BAN,RESTORE,CLEAR_CONTENT"`
		Reason string                    `json:"reason" maxLength:"64" doc:"Reason key (MOD-16)"`
		Note   string                    `json:"note" maxLength:"2000" doc:"At least 10 characters, internal (MOD-16)"`
		Days   int                       `json:"days,omitempty" doc:"Suspension length, 1 to 90 days"`
		Field  enum.ClearableField       `json:"field,omitempty" enum:"BIO,JOB_TITLE,COMPANY,SCHOOL,PROMPTS"`
	}
}

// ActionOutput is the body of adminModerateUser.
type ActionOutput struct {
	Action biz.Action `json:"action"`
}

type userPath struct {
	UserID string `path:"userId" format:"uuid"`
}

// ActionsOutput is the body of adminModerationActions.
type ActionsOutput struct {
	Actions []biz.Action `json:"actions"`
}

// BanEntriesInput pages the ban list (MOD-21).
type BanEntriesInput struct{ paging.Input }

// BanEntriesOutput is the body of adminBanEntries.
type BanEntriesOutput = paging.Page[biz.BanEntry]

// AddBanEntryInput lists a value by hand (MOD-23).
type AddBanEntryInput struct {
	Body struct {
		Kind   string `json:"kind" enum:"EMAIL,PROVIDER_SUBJECT,PHONE"`
		Value  string `json:"value" minLength:"1" maxLength:"320" doc:"Hashed on the way in, never stored"`
		Reason string `json:"reason" maxLength:"64"`
		Note   string `json:"note" maxLength:"2000" doc:"At least 10 characters"`
	}
}

// BanEntryOutput is the body of adminAddBanEntry.
type BanEntryOutput struct {
	Entry biz.BanEntry `json:"entry"`
}

// RemoveBanEntryInput removes an entry by hand with a note (MOD-22).
type RemoveBanEntryInput struct {
	ID   string `path:"id" format:"uuid"`
	Body struct {
		Note string `json:"note" maxLength:"2000" doc:"At least 10 characters"`
	}
}

// AppealQueueInput filters the appeal queue (MOD-84).
type AppealQueueInput struct {
	paging.Input
	Status enum.AppealStatus `query:"status" enum:"PENDING,UPHELD,OVERTURNED" default:"PENDING"`
}

// AppealQueueOutput is the body of adminAppealQueue.
type AppealQueueOutput = paging.Page[biz.AppealItem]

// DecideBanAppealInput upholds or overturns an appeal (MOD-85).
type DecideBanAppealInput struct {
	ID   string `path:"id" format:"uuid"`
	Body struct {
		Decision enum.AppealDecision `json:"decision" enum:"UPHOLD,OVERTURN"`
		Note     string              `json:"note" maxLength:"2000" doc:"At least 10 characters, internal"`
	}
}

// AppealOutput is the body of adminDecideBanAppeal.
type AppealOutput struct {
	Appeal biz.AppealItem `json:"appeal"`
}

// VerificationQueueInput pages the verification queue.
type VerificationQueueInput struct{ paging.Input }

// VerificationQueueOutput is the body of adminVerificationQueue.
type VerificationQueueOutput = paging.Page[biz.VerificationItem]

// ReviewVerificationInput decides a selfie request (MOD-65).
type ReviewVerificationInput struct {
	ID   string `path:"id" format:"uuid"`
	Body struct {
		Decision enum.ModerationDecision `json:"decision" enum:"APPROVE,REJECT"`
		Reason   string                  `json:"reason,omitempty" enum:"pose_mismatch,face_mismatch,not_live,low_quality,multiple_people,other" doc:"Required to reject"`
	}
}

// VerificationItemOutput is the body of adminReviewVerification.
type VerificationItemOutput struct {
	Item biz.VerificationItem `json:"item"`
}

func (h *Handler) registerActions(api huma.API) {
	huma.Register(api, h.adminOp(api, "adminModerateUser", post, "/admin/moderation/users/{userId}/actions", "Warn, suspend, ban, restore or clear content; the permission depends on the type (MOD-34)"),
		func(ctx context.Context, in *ModerateUserInput) (*output[ActionOutput], error) {
			id, err := adminID(ctx)
			if err != nil {
				return nil, err
			}
			if err := grants(ctx, sanctionPermission[in.Body.Type]); err != nil {
				return nil, err
			}
			a, err := h.Svc.Act(ctx, id, biz.ActInput{UserID: in.UserID, Type: in.Body.Type, Reason: in.Body.Reason, Note: in.Body.Note, Days: in.Body.Days, Field: in.Body.Field}, nil)
			return wrap(ActionOutput{Action: a}, err)
		})

	huma.Register(api, h.adminOp(api, "adminModerationActions", get, "/admin/moderation/users/{userId}/actions", "A member's action history, newest first", enum.PermissionKeyUserRead),
		func(ctx context.Context, in *userPath) (*output[ActionsOutput], error) {
			a, err := h.Svc.ModerationActions(ctx, in.UserID)
			return wrap(ActionsOutput{Actions: a}, err)
		})

	huma.Register(api, h.adminOp(api, "adminBanEntries", get, "/admin/moderation/ban-entries", "The ban list: hash prefixes only, newest first (MOD-21)", enum.PermissionKeyBanListRead),
		func(ctx context.Context, in *BanEntriesInput) (*output[BanEntriesOutput], error) {
			return wrap(h.Svc.BanEntries(ctx, in.Input))
		})

	huma.Register(api, h.adminOp(api, "adminAddBanEntry", post, "/admin/moderation/ban-entries", "Lists a value by hand (MOD-23)", enum.PermissionKeyBanListWrite),
		func(ctx context.Context, in *AddBanEntryInput) (*output[BanEntryOutput], error) {
			id, err := adminID(ctx)
			if err != nil {
				return nil, err
			}
			e, err := h.Svc.AddBanEntry(ctx, id, biz.AddBanEntryInput{Kind: in.Body.Kind, Value: in.Body.Value, Reason: in.Body.Reason, Note: in.Body.Note})
			return wrap(BanEntryOutput{Entry: e}, err)
		})

	huma.Register(api, h.adminOp(api, "adminRemoveBanEntry", post, "/admin/moderation/ban-entries/{id}/remove", "Removes an entry by hand with a note (MOD-22)", enum.PermissionKeyBanListWrite),
		func(ctx context.Context, in *RemoveBanEntryInput) (*output[ModerationOKOutput], error) {
			id, err := adminID(ctx)
			if err != nil {
				return nil, err
			}
			return wrap(ModerationOKOutput{OK: true}, h.Svc.RemoveBanEntry(ctx, id, in.ID, in.Body.Note))
		})

	huma.Register(api, h.adminOp(api, "adminAppealQueue", get, "/admin/moderation/appeals", "Appeals of a status: pending oldest first (MOD-84)", enum.PermissionKeyReportRead),
		func(ctx context.Context, in *AppealQueueInput) (*output[AppealQueueOutput], error) {
			return wrap(h.Svc.AppealQueue(ctx, in.Status, in.Input))
		})

	huma.Register(api, h.adminOp(api, "adminDecideBanAppeal", post, "/admin/moderation/appeals/{id}/decide", "Upholds or overturns an appeal; an overturn also needs user:restore (MOD-85)", enum.PermissionKeyReportResolve),
		func(ctx context.Context, in *DecideBanAppealInput) (*output[AppealOutput], error) {
			id, err := adminID(ctx)
			if err != nil {
				return nil, err
			}
			if in.Body.Decision == enum.AppealDecisionOverturn {
				if err := grants(ctx, enum.PermissionKeyUserRestore); err != nil {
					return nil, err
				}
			}
			a, err := h.Svc.DecideAppeal(ctx, id, in.ID, in.Body.Decision, in.Body.Note)
			return wrap(AppealOutput{Appeal: a}, err)
		})

	huma.Register(api, h.adminOp(api, "adminVerificationQueue", get, "/admin/moderation/verifications", "Pending selfie requests, oldest first (MOD-64)", enum.PermissionKeyPhotoReview),
		func(ctx context.Context, in *VerificationQueueInput) (*output[VerificationQueueOutput], error) {
			return wrap(h.Svc.VerificationQueue(ctx, in.Input))
		})

	huma.Register(api, h.adminOp(api, "adminReviewVerification", post, "/admin/moderation/verifications/{id}/review", "Approves or rejects a selfie request (MOD-65)", enum.PermissionKeyPhotoReview),
		func(ctx context.Context, in *ReviewVerificationInput) (*output[VerificationItemOutput], error) {
			id, err := adminID(ctx)
			if err != nil {
				return nil, err
			}
			item, err := h.Svc.ReviewVerification(ctx, id, in.ID, in.Body.Decision, in.Body.Reason)
			return wrap(VerificationItemOutput{Item: item}, err)
		})
}
