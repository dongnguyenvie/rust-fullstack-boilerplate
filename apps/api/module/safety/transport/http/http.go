// Package http is the REST surface of the safety module: block, report, past contacts and
// contact blocking.
package http

import (
	"context"
	nethttp "net/http"

	"github.com/danielgtaylor/huma/v2"

	"api/common/apperror"
	"api/common/reqctx"
	"api/internal/enum"
	"api/middleware"
	"api/module/safety/biz"
)

const tag = "safety"

// Handler holds the use cases the operations call.
type Handler struct {
	Svc    *biz.Service
	Guards *middleware.Guards
}

// SafetyOKOutput is the body of blockUser, reportUser and removeAllContactBlocks.
type SafetyOKOutput struct {
	OK bool `json:"ok"`
}

type output[T any] struct{ Body T }

func wrap[T any](v T, err error) (*output[T], error) {
	if err != nil {
		return nil, err
	}
	return &output[T]{Body: v}, nil
}

func member(ctx context.Context) (string, error) {
	m, found := reqctx.MemberFrom(ctx)
	if !found {
		return "", apperror.Unauthenticated("sign-in required")
	}
	return m.UserID, nil
}

func (h *Handler) op(api huma.API, id, method, path, summary string) huma.Operation {
	return huma.Operation{
		OperationID: id, Method: method, Path: path, Tags: []string{tag}, Summary: summary,
		Security: middleware.MemberSecurity, Middlewares: huma.Middlewares{h.Guards.MemberAuth(api)},
	}
}

// BlockUserInput is SAF-1.
type BlockUserInput struct {
	UserID string `json:"userId" format:"uuid"`
}

// ReportUserInput is SAF-9.
type ReportUserInput struct {
	UserID         string             `json:"userId" format:"uuid"`
	Reason         enum.ReportReason  `json:"reason" enum:"FAKE_PROFILE,INAPPROPRIATE_PHOTOS,INAPPROPRIATE_MESSAGES,HARASSMENT,SPAM_SCAM,UNDERAGE,OFFLINE_BEHAVIOR,OTHER"`
	Details        string             `json:"details,omitempty" maxLength:"500" doc:"Required for OTHER"`
	Context        enum.ReportContext `json:"context" enum:"PROFILE,CHAT,MATCH,PAST_CONTACT"`
	ConversationID string             `json:"conversationId,omitempty" format:"uuid"`
}

// ReportableContactsOutput is the body of reportableContacts.
type ReportableContactsOutput struct {
	Contacts []biz.ReportableContact `json:"contacts"`
}

// ContactBlockSummaryOutput is the body of contactBlocks and syncContactBlocks.
type ContactBlockSummaryOutput struct {
	Summary biz.ContactBlockSummary `json:"summary"`
}

// ContactHashInput is one uploaded hash.
type ContactHashInput struct {
	Kind string `json:"kind" enum:"PHONE,EMAIL"`
	Hash string `json:"hash" pattern:"^[0-9a-f]{64}$"`
}

// SyncContactBlocksInput is SAF-48..51.
type SyncContactBlocksInput struct {
	PepperVersion string             `json:"pepperVersion"`
	Hashes        []ContactHashInput `json:"hashes" maxItems:"5000"`
}

var (
	get  = nethttp.MethodGet
	post = nethttp.MethodPost
	put  = nethttp.MethodPut
	del  = nethttp.MethodDelete
)

// Register adds the operations.
func (h *Handler) Register(api huma.API) {
	huma.Register(api, h.op(api, "blockUser", post, "/safety/blocks", "Blocks a member; idempotent, no unblock (SAF-1..7)"),
		func(ctx context.Context, in *struct{ Body BlockUserInput }) (*output[SafetyOKOutput], error) {
			userID, err := member(ctx)
			if err != nil {
				return nil, err
			}
			return wrap(SafetyOKOutput{OK: true}, h.Svc.BlockUser(ctx, userID, in.Body.UserID))
		})

	huma.Register(api, h.op(api, "reportUser", post, "/safety/reports", "Reports a member and blocks them (SAF-9..17)"),
		func(ctx context.Context, in *struct{ Body ReportUserInput }) (*output[SafetyOKOutput], error) {
			userID, err := member(ctx)
			if err != nil {
				return nil, err
			}
			b := in.Body
			return wrap(SafetyOKOutput{OK: true}, h.Svc.ReportUser(ctx, userID, biz.ReportInput{
				UserID: b.UserID, Reason: b.Reason, Details: b.Details, Context: b.Context, ConversationID: b.ConversationID,
			}))
		})

	huma.Register(api, h.op(api, "reportableContacts", get, "/safety/reportable-contacts", "People matched with in the last 180 days, for Past matches (SAF-13)"),
		func(ctx context.Context, _ *struct{}) (*output[ReportableContactsOutput], error) {
			userID, err := member(ctx)
			if err != nil {
				return nil, err
			}
			c, err := h.Svc.ReportableContacts(ctx, userID)
			return wrap(ReportableContactsOutput{Contacts: c}, err)
		})

	huma.Register(api, h.op(api, "contactBlockConfig", get, "/safety/contact-blocks/config", "The pepper and its version (SAF-49)"),
		func(ctx context.Context, _ *struct{}) (*output[biz.ContactBlockConfig], error) {
			if _, err := member(ctx); err != nil {
				return nil, err
			}
			return wrap(h.Svc.ContactBlockConfig(), nil)
		})

	huma.Register(api, h.op(api, "contactBlocks", get, "/safety/contact-blocks", "Count and last sync of the blocked contact hashes (SAF-55)"),
		func(ctx context.Context, _ *struct{}) (*output[ContactBlockSummaryOutput], error) {
			userID, err := member(ctx)
			if err != nil {
				return nil, err
			}
			s, err := h.Svc.ContactBlocks(ctx, userID)
			return wrap(ContactBlockSummaryOutput{Summary: s}, err)
		})

	huma.Register(api, h.op(api, "syncContactBlocks", put, "/safety/contact-blocks", "Replaces the whole set of blocked contact hashes (SAF-48..51)"),
		func(ctx context.Context, in *struct{ Body SyncContactBlocksInput }) (*output[ContactBlockSummaryOutput], error) {
			userID, err := member(ctx)
			if err != nil {
				return nil, err
			}
			hashes := make([]biz.ContactHash, len(in.Body.Hashes))
			for i, h := range in.Body.Hashes {
				hashes[i] = biz.ContactHash{Kind: h.Kind, Hash: h.Hash}
			}
			s, err := h.Svc.SyncContactBlocks(ctx, userID, in.Body.PepperVersion, hashes)
			return wrap(ContactBlockSummaryOutput{Summary: s}, err)
		})

	huma.Register(api, h.op(api, "removeAllContactBlocks", del, "/safety/contact-blocks", "Deletes every blocked contact hash (SAF-52)"),
		func(ctx context.Context, _ *struct{}) (*output[SafetyOKOutput], error) {
			userID, err := member(ctx)
			if err != nil {
				return nil, err
			}
			return wrap(SafetyOKOutput{OK: true}, h.Svc.RemoveAllContactBlocks(ctx, userID))
		})

	// gen:operations
}
