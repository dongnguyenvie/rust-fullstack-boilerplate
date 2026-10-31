package biz

import (
	"context"
	"time"

	"api/module/users/model"
	"api/module/users/port"
)

// AuthReadsStore is what the auth reads need from storage.
type AuthReadsStore interface {
	FindAuthMember(ctx context.Context, id string) (*model.User, error)
	CreateAuthMember(ctx context.Context, m model.User) error
	SetAuthMemberName(ctx context.Context, id, name string, now time.Time) error
	TouchAuthMemberLastActive(ctx context.Context, id string, now time.Time, throttle time.Duration) error
}

// AuthReads answers the auth module's reads and writes of the users table.
type AuthReads struct{ store AuthReadsStore }

var _ port.AuthReads = (*AuthReads)(nil)

// NewAuthReads returns the reads.
func NewAuthReads(store AuthReadsStore) *AuthReads { return &AuthReads{store: store} }

// Find implements port.AuthReads.
func (a *AuthReads) Find(ctx context.Context, id string) (*port.AuthMember, error) {
	u, err := a.store.FindAuthMember(ctx, id)
	if err != nil || u == nil {
		return nil, err
	}
	return &port.AuthMember{
		ID: u.ID, Email: u.Email, Phone: u.Phone, Name: u.Name, Status: u.Status, SuspendedUntil: u.SuspendedUntil,
		DeletedAt: u.DeletedAt, PurgeAfter: u.PurgeAfter, PurgedAt: u.PurgedAt,
		OnboardingCompletedAt: u.OnboardingCompletedAt, CreatedAt: u.CreatedAt, UpdatedAt: u.UpdatedAt,
	}, nil
}

// Create implements port.AuthReads.
func (a *AuthReads) Create(ctx context.Context, m port.AuthMember) error {
	return a.store.CreateAuthMember(ctx, model.User{
		ID: m.ID, Email: m.Email, Phone: m.Phone, Name: m.Name, Status: m.Status, CreatedAt: m.CreatedAt, UpdatedAt: m.UpdatedAt,
	})
}

// SetName implements port.AuthReads.
func (a *AuthReads) SetName(ctx context.Context, id, name string) error {
	return a.store.SetAuthMemberName(ctx, id, name, time.Now().UTC())
}

// TouchLastActive implements port.AuthReads.
func (a *AuthReads) TouchLastActive(ctx context.Context, id string, now time.Time, throttle time.Duration) error {
	return a.store.TouchAuthMemberLastActive(ctx, id, now, throttle)
}
