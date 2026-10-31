package biz

import (
	"errors"
	"time"

	"api/common/apperror"
	"api/internal/enum"
	"api/module/auth/model"
	"api/module/auth/port"
	usersport "api/module/users/port"
)

func toAuthUser(m *usersport.AuthMember) port.AuthUser {
	u := port.AuthUser{ID: m.ID, Name: m.Name, Status: enum.MemberStatus(m.Status)}
	if !model.IsPhoneUserEmail(m.Email) {
		email := m.Email
		u.Email = &email
	}
	return u
}

// assertSignInAllowed is the status-table refusal (accounts.md "Member status").
func assertSignInAllowed(m *usersport.AuthMember, now time.Time) error {
	switch {
	case m.Status == string(enum.MemberStatusBanned):
		return model.ErrAccountBanned
	case m.Status == string(enum.MemberStatusSuspended) && (m.SuspendedUntil == nil || m.SuspendedUntil.After(now)):
		var until any
		if m.SuspendedUntil != nil {
			until = m.SuspendedUntil.UTC()
		}
		return model.ErrAccountSuspended.WithExtra("until", until)
	case m.Status == string(enum.MemberStatusDeleted) || m.DeletedAt != nil:
		var purgeAt any
		if m.DeletedAt != nil {
			purgeAt = m.DeletedAt.Add(model.DeletionGraceDays * 24 * time.Hour).UTC()
		}
		return model.ErrAccountPendingDeletion.WithExtra("purgeAt", purgeAt)
	}
	return nil
}

// memberRefused reports a status the member token check refuses like a revoked session (ACC-36):
// deleted, suspended or banned.
func memberRefused(status string) bool {
	switch enum.MemberStatus(status) {
	case enum.MemberStatusDeleted, enum.MemberStatusSuspended, enum.MemberStatusBanned:
		return true
	}
	return false
}

func asAppError(err error) *apperror.Error {
	var e *apperror.Error
	if errors.As(err, &e) {
		return e
	}
	return apperror.Internal(err)
}
