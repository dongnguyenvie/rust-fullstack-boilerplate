package biz

import (
	"context"
	"errors"
	"time"

	"api/common/apperror"
	"api/common/ids"
	"api/common/reqctx"
	"api/common/validate"
	"api/component/audit"
	"api/internal/enum"
	"api/module/admin/model"
)

// AccountsStore is the persistence of staff accounts. Disable and ResetTotp also revoke the
// sessions of the admin, in the same transaction.
type AccountsStore interface {
	List(ctx context.Context) ([]model.Account, error)
	ByID(ctx context.Context, id string) (*model.Account, error)
	// Create returns model.ErrEmailInUse for a duplicate email.
	Create(ctx context.Context, a *model.Account) error
	SetRole(ctx context.Context, id, role string, at time.Time) (*model.Account, error)
	CountOtherActiveAdmins(ctx context.Context, id string) (int64, error)
	Disable(ctx context.Context, id string, at time.Time) (*model.Account, error)
	Enable(ctx context.Context, id string, at time.Time) (*model.Account, error)
	ResetTotp(ctx context.Context, id string, at time.Time) (*model.Account, error)
}

// InviteMailer sends the invitation with the temporary password (mail `admin-invite`).
type InviteMailer interface {
	SendInvite(ctx context.Context, to, role, temporaryPassword string) error
}

// Accounts is admin management (`admin:write`, ADM-3). Every change is audited.
type Accounts struct {
	store AccountsStore
	mail  InviteMailer
	d     Deps
}

// NewAccounts returns the account use cases.
func NewAccounts(store AccountsStore, mail InviteMailer, d Deps) *Accounts {
	return &Accounts{store: store, mail: mail, d: d}
}

// Account is a staff account as the console lists it.
type Account struct {
	ID                 string           `json:"id"`
	Email              string           `json:"email"`
	Role               enum.RoleName    `json:"role"`
	Status             enum.AdminStatus `json:"status"`
	TotpEnabled        bool             `json:"totpEnabled"`
	MustChangePassword bool             `json:"mustChangePassword"`
	LockedUntil        *time.Time       `json:"lockedUntil"`
	LastSignInAt       *time.Time       `json:"lastSignInAt"`
	CreatedAt          time.Time        `json:"createdAt"`
}

// Invitation is the result of creating an account.
type Invitation struct {
	Account           Account `json:"account"`
	TemporaryPassword string  `json:"temporaryPassword" doc:"Shown once to the inviting admin; also mailed to the invitee"`
	InviteEmailQueued bool    `json:"inviteEmailQueued"`
}

func accountOf(a *model.Account) Account {
	return Account{
		ID: a.ID, Email: a.Email, Role: enum.RoleName(a.Role), Status: enum.AdminStatus(a.Status),
		TotpEnabled: a.TotpEnabledAt != nil, MustChangePassword: a.MustChangePassword,
		LockedUntil: a.LockedUntil, LastSignInAt: a.LastSignInAt, CreatedAt: a.CreatedAt,
	}
}

// record writes the audit row; an error fails the change (it rolls back with Deps.Tx).
func (s *Accounts) record(ctx context.Context, actor, target, action string, before, after any) error {
	ip, ua := clientOf(ctx)
	err := s.d.Audit.Write(ctx, audit.Event{
		ActorID: actor, Action: action, EntityType: model.EntityAdminAccount, EntityID: target,
		BeforeState: before, AfterState: after, ActorIP: ip, UserAgent: ua, CreatedAt: s.d.Clock.Now(),
	})
	if err != nil {
		s.d.Log.ErrorContext(ctx, "admin audit write failed", "action", action, "err", err)
		return apperror.Internal(err)
	}
	return nil
}

// audited runs the change and its audit row in one transaction.
func (s *Accounts) audited(ctx context.Context, fn func(ctx context.Context) error) error {
	if s.d.Tx == nil {
		return fn(ctx)
	}
	return s.d.Tx.InTx(ctx, fn)
}

// List returns every account, oldest first.
func (s *Accounts) List(ctx context.Context) ([]Account, error) {
	rows, err := s.store.List(ctx)
	if err != nil {
		return nil, apperror.Internal(err)
	}
	out := make([]Account, len(rows))
	for i := range rows {
		out[i] = accountOf(&rows[i])
	}
	return out, nil
}

// Create invites a staff member: the account gets a temporary password that must be changed at
// the first sign-in (ADM-20). A mail failure does not undo the account.
func (s *Accounts) Create(ctx context.Context, actor reqctx.Admin, email string, role enum.RoleName) (Invitation, error) {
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
	hash, err := s.d.Hasher.Hash(temporary)
	if err != nil {
		return Invitation{}, apperror.Internal(err)
	}
	now := s.d.Clock.Now()
	created := &model.Account{
		ID: ids.New(), Email: email, PasswordHash: hash, MustChangePassword: true, Role: string(role),
		Status: string(enum.AdminStatusActive), CreatedByID: ptr(actor.AdminID), CreatedAt: now, UpdatedAt: now,
	}
	err = s.audited(ctx, func(ctx context.Context) error {
		if err := s.store.Create(ctx, created); err != nil {
			if errors.Is(err, model.ErrEmailInUse) {
				return model.ErrEmailInUse
			}
			return apperror.Internal(err)
		}
		return s.record(ctx, actor.AdminID, created.ID, model.ActionCreate, nil, map[string]string{"role": string(role)})
	})
	if err != nil {
		return Invitation{}, err
	}
	queued := true
	if err := s.mail.SendInvite(ctx, email, string(role), temporary); err != nil {
		queued = false
		s.d.Log.WarnContext(ctx, "admin_invite_not_queued", "reason", err.Error())
	}
	return Invitation{Account: accountOf(created), TemporaryPassword: temporary, InviteEmailQueued: queued}, nil
}

// SetRole changes a role. ADM-5: nobody changes their own role, and the last active admin cannot
// be demoted.
func (s *Accounts) SetRole(ctx context.Context, actor reqctx.Admin, id string, role enum.RoleName) (Account, error) {
	if actor.AdminID == id {
		return Account{}, model.ErrSelfChange
	}
	if !validate.OneOf(role, enum.RoleNameValues...) {
		return Account{}, model.ErrInvalidRole
	}
	target, err := s.target(ctx, id)
	if err != nil {
		return Account{}, err
	}
	if target.Role == string(enum.RoleNameAdmin) && role != enum.RoleNameAdmin {
		if err := s.assertOtherActiveAdmin(ctx, id); err != nil {
			return Account{}, err
		}
	}
	var updated *model.Account
	err = s.audited(ctx, func(ctx context.Context) error {
		var err error
		if updated, err = s.store.SetRole(ctx, id, string(role), s.d.Clock.Now()); err != nil {
			return apperror.Internal(err)
		}
		return s.record(ctx, actor.AdminID, id, model.ActionRoleSet, map[string]string{"role": target.Role}, map[string]string{"role": string(role)})
	})
	if err != nil {
		return Account{}, err
	}
	return accountOf(updated), nil
}

// Disable ends the admin's sessions at once.
func (s *Accounts) Disable(ctx context.Context, actor reqctx.Admin, id string) (Account, error) {
	if actor.AdminID == id {
		return Account{}, model.ErrSelfChange
	}
	target, err := s.target(ctx, id)
	if err != nil {
		return Account{}, err
	}
	if target.Role == string(enum.RoleNameAdmin) && target.Status == string(enum.AdminStatusActive) {
		if err := s.assertOtherActiveAdmin(ctx, id); err != nil {
			return Account{}, err
		}
	}
	var updated *model.Account
	err = s.audited(ctx, func(ctx context.Context) error {
		var err error
		if updated, err = s.store.Disable(ctx, id, s.d.Clock.Now()); err != nil {
			return apperror.Internal(err)
		}
		return s.record(ctx, actor.AdminID, id, model.ActionDisable,
			map[string]string{"status": target.Status}, map[string]string{"status": string(enum.AdminStatusDisabled)})
	})
	if err != nil {
		return Account{}, err
	}
	return accountOf(updated), nil
}

// Enable reactivates an account and clears its lock.
func (s *Accounts) Enable(ctx context.Context, actor reqctx.Admin, id string) (Account, error) {
	target, err := s.target(ctx, id)
	if err != nil {
		return Account{}, err
	}
	var updated *model.Account
	err = s.audited(ctx, func(ctx context.Context) error {
		var err error
		if updated, err = s.store.Enable(ctx, id, s.d.Clock.Now()); err != nil {
			return apperror.Internal(err)
		}
		return s.record(ctx, actor.AdminID, id, model.ActionEnable,
			map[string]string{"status": target.Status}, map[string]string{"status": string(enum.AdminStatusActive)})
	})
	if err != nil {
		return Account{}, err
	}
	return accountOf(updated), nil
}

// ResetTotp is for a lost authenticator and recovery codes: the admin enrols again at the next
// sign-in (ACC-85).
func (s *Accounts) ResetTotp(ctx context.Context, actor reqctx.Admin, id string) (Account, error) {
	if _, err := s.target(ctx, id); err != nil {
		return Account{}, err
	}
	var updated *model.Account
	err := s.audited(ctx, func(ctx context.Context) error {
		var err error
		if updated, err = s.store.ResetTotp(ctx, id, s.d.Clock.Now()); err != nil {
			return apperror.Internal(err)
		}
		return s.record(ctx, actor.AdminID, id, model.ActionTotpReset, nil, nil)
	})
	if err != nil {
		return Account{}, err
	}
	return accountOf(updated), nil
}

func (s *Accounts) target(ctx context.Context, id string) (*model.Account, error) {
	a, err := s.store.ByID(ctx, id)
	if err != nil {
		return nil, apperror.Internal(err)
	}
	if a == nil {
		return nil, model.ErrNotFound
	}
	return a, nil
}

func (s *Accounts) assertOtherActiveAdmin(ctx context.Context, id string) error {
	n, err := s.store.CountOtherActiveAdmins(ctx, id)
	if err != nil {
		return apperror.Internal(err)
	}
	if n == 0 {
		return model.ErrLastAdmin
	}
	return nil
}
