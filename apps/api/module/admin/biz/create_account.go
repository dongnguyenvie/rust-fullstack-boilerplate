package biz

import (
	"context"
	"errors"

	"api/common/apperror"
	"api/common/ids"
	"api/common/reqctx"
	"api/common/validate"
	"api/internal/enum"
	"api/module/admin/model"
)

// CreateAccountStore is what an invitation needs from storage.
type CreateAccountStore interface {
	Tx
	// Create returns model.ErrEmailInUse for a duplicate email.
	Create(ctx context.Context, a *model.Account) error
}

// InviteMailer sends the invitation with the temporary password (mail `admin-invite`).
type InviteMailer interface {
	SendInvite(ctx context.Context, to, role, temporaryPassword string) error
}

// Invitation is the result of creating an account.
type Invitation struct {
	Account           Account
	TemporaryPassword string
	InviteEmailQueued bool
}

// CreateAccount invites a staff member (`admin:write`, ADM-3, ADM-20).
type CreateAccount struct {
	store CreateAccountStore
	d     Deps
}

// NewCreateAccount returns the use case.
func NewCreateAccount(store CreateAccountStore, d Deps) *CreateAccount {
	return &CreateAccount{store: store, d: d}
}

// Run creates the account with a temporary password that must be changed at the first sign-in. A
// mail failure does not undo the account.
func (u *CreateAccount) Run(ctx context.Context, actor reqctx.Admin, email string, role enum.RoleName) (Invitation, error) {
	email = validate.NormalizeEmail(email)
	if !validate.Email(email) {
		return Invitation{}, apperror.BadRequest(apperror.CodeInvalidEmail, "")
	}
	if !validate.OneOf(role, enum.RoleNameValues...) {
		return Invitation{}, model.ErrInvalidRole
	}
	temporary, err := randomToken()
	if err != nil {
		return Invitation{}, apperror.Internal(err)
	}
	temporary = temporary[:24]
	hash, err := u.d.Hasher.Hash(temporary)
	if err != nil {
		return Invitation{}, apperror.Internal(err)
	}
	now := u.d.Clock.Now()
	created := &model.Account{
		ID: ids.New(), Email: email, PasswordHash: hash, MustChangePassword: true, Role: string(role),
		Status: string(enum.AdminStatusActive), CreatedByID: ptr(actor.AdminID), CreatedAt: now, UpdatedAt: now,
	}
	err = u.store.InTx(ctx, func(ctx context.Context) error {
		if err := u.store.Create(ctx, created); err != nil {
			if errors.Is(err, model.ErrEmailInUse) {
				return model.ErrEmailInUse
			}
			return apperror.Internal(err)
		}
		return recordAccountChange(ctx, u.d, actor, created.ID, model.ActionCreate, nil, map[string]string{"role": string(role)})
	})
	if err != nil {
		return Invitation{}, err
	}
	queued := true
	if err := u.d.Mailer.SendInvite(ctx, email, string(role), temporary); err != nil {
		queued = false
		u.d.Log.WarnContext(ctx, "admin_invite_not_queued", "reason", err.Error())
	}
	return Invitation{Account: accountOf(created), TemporaryPassword: temporary, InviteEmailQueued: queued}, nil
}
