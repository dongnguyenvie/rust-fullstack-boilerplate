package http

import (
	"context"
	"net/http"
	"time"

	"github.com/danielgtaylor/huma/v2"

	"api/common/httpx"
	"api/module/users/biz"
)

// DeleteAccountInput carries the optional reason.
type DeleteAccountInput struct {
	Reason *string `json:"reason,omitempty" maxLength:"500"`
}

// AccountDeletion is when the account was deleted and when the purge removes it (ACC-61).
type AccountDeletion struct {
	DeletedAt time.Time `json:"deletedAt"`
	PurgeAt   time.Time `json:"purgeAt"`
}

// DeleteAccountOutputBody says when the purge removes the data (ACC-61).
type DeleteAccountOutputBody struct {
	Deletion AccountDeletion `json:"deletion"`
}

func (h *Handler) registerDeleteAccount(api huma.API) {
	uc := biz.NewDeleteAccount(h.Store, h.Deps)
	// ACC-60: open before consent (ACC-27).
	huma.Register(api, h.operation(api, "deleteAccount", http.MethodPost, "/me/deletion", "Delete my account", false),
		func(ctx context.Context, in *struct{ Body DeleteAccountInput }) (*httpx.Output[DeleteAccountOutputBody], error) {
			id, err := httpx.MemberID(ctx)
			if err != nil {
				return nil, err
			}
			d, err := uc.Run(ctx, id, in.Body.Reason)
			return httpx.Wrap(DeleteAccountOutputBody{Deletion: AccountDeletion{DeletedAt: d.DeletedAt, PurgeAt: d.PurgeAt}}, err)
		})
}
