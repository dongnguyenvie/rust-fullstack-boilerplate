package biz

import (
	"context"
	"time"

	"api/common/apperror"
	"api/common/reqctx"
	"api/component/audit"
	"api/internal/enum"
	"api/module/admin/model"
)

// Account is a staff account as the console lists it.
type Account struct {
	ID                 string
	Email              string
	Role               enum.RoleName
	Status             enum.AdminStatus
	TotpEnabled        bool
	MustChangePassword bool
	LockedUntil        *time.Time
	LastSignInAt       *time.Time
	CreatedAt          time.Time
}

func accountOf(a *model.Account) Account {
	return Account{
		ID: a.ID, Email: a.Email, Role: enum.RoleName(a.Role), Status: enum.AdminStatus(a.Status),
		TotpEnabled: a.TotpEnabledAt != nil, MustChangePassword: a.MustChangePassword,
		LockedUntil: a.LockedUntil, LastSignInAt: a.LastSignInAt, CreatedAt: a.CreatedAt,
	}
}

// accountReaderByID loads the target of an account change.
type targetStore interface {
	ByID(ctx context.Context, id string) (*model.Account, error)
}

// adminTarget loads the account an admin changes, or NOT_FOUND.
func adminTarget(ctx context.Context, store targetStore, id string) (*model.Account, error) {
	a, err := store.ByID(ctx, id)
	if err != nil {
		return nil, apperror.Internal(err)
	}
	if a == nil {
		return nil, model.ErrNotFound
	}
	return a, nil
}

// lastAdminStore counts the other active admins.
type lastAdminStore interface {
	CountOtherActiveAdmins(ctx context.Context, id string) (int64, error)
}

// assertOtherActiveAdmin refuses to demote or disable the last active admin (ADM-5).
func assertOtherActiveAdmin(ctx context.Context, store lastAdminStore, id string) error {
	n, err := store.CountOtherActiveAdmins(ctx, id)
	if err != nil {
		return apperror.Internal(err)
	}
	if n == 0 {
		return model.ErrLastAdmin
	}
	return nil
}

// recordAccountChange writes the audit row of an account change; an error fails the change (it
// rolls back with the transaction, ADM-3).
func recordAccountChange(ctx context.Context, d Deps, actor reqctx.Admin, target, action string, before, after any) error {
	return recordAudit(ctx, d, audit.Event{
		ActorID: actor.AdminID, Action: action, EntityID: target, BeforeState: before, AfterState: after,
	})
}
