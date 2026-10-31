package biz

import (
	"context"
	"time"

	authport "api/module/auth/port"
	"api/module/users/model"
)

// AdminAccountStore is what the account section needs from storage.
type AdminAccountStore interface {
	FindUser(ctx context.Context, id string) (*model.User, error)
}

// AdminSignInMethod is one identity; email masked without user:read_private.
type AdminSignInMethod struct {
	Provider  string
	Email     *string
	CreatedAt time.Time
}

// AdminAccountInfo is the `account` section of the member detail.
type AdminAccountInfo struct {
	Status         string
	SuspendedUntil *time.Time
	CreatedAt      time.Time
	LastActiveAt   *time.Time
	DeletedAt      *time.Time
	PurgeAfter     *time.Time
	Email          *string
	SignInMethods  []AdminSignInMethod
}

func maskOf(canSeePrivate bool) func(*string) *string {
	return func(e *string) *string {
		if e == nil || canSeePrivate {
			return e
		}
		m := MaskEmail(*e)
		return &m
	}
}

// AdminAccount is the `account` section.
type AdminAccount struct {
	store AdminAccountStore
	d     Deps
}

// NewAdminAccount returns the use case.
func NewAdminAccount(store AdminAccountStore, d Deps) *AdminAccount {
	return &AdminAccount{store: store, d: d}
}

// Run loads the section; nil when there is no such member.
func (u *AdminAccount) Run(ctx context.Context, userID string, canSeePrivate bool) (*AdminAccountInfo, error) {
	m, err := u.store.FindUser(ctx, userID)
	if err != nil || m == nil {
		return nil, err
	}
	info := AdminAccountInfo{
		Status: m.Status, SuspendedUntil: m.SuspendedUntil, CreatedAt: m.CreatedAt, LastActiveAt: m.LastActiveAt,
		DeletedAt: m.DeletedAt, PurgeAfter: m.PurgeAfter, SignInMethods: []AdminSignInMethod{},
	}
	if isDeleted(m) {
		return &info, nil
	}
	mask := maskOf(canSeePrivate)
	email := m.Email
	info.Email = mask(&email)
	var identities []authport.UserIdentity
	if identities, err = u.d.Identities.Identities(ctx, userID); err != nil {
		return nil, err
	}
	for _, i := range identities {
		info.SignInMethods = append(info.SignInMethods, AdminSignInMethod{Provider: i.Provider, Email: mask(i.Email), CreatedAt: i.CreatedAt})
	}
	return &info, nil
}
