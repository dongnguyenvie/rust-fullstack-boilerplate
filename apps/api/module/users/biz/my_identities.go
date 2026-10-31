package biz

import (
	"context"
	"time"

	"api/internal/enum"
	authport "api/module/auth/port"
)

// MemberIdentity is one linked sign-in method.
type MemberIdentity struct {
	ID        string
	Provider  enum.AuthProvider
	Email     *string
	Phone     *string
	CreatedAt time.Time
}

func memberIdentityOf(r authport.UserIdentity) MemberIdentity {
	out := MemberIdentity{ID: r.ID, Provider: enum.AuthProvider(r.Provider), Email: r.Email, CreatedAt: r.CreatedAt}
	if r.Provider == string(enum.AuthProviderPhone) {
		phone := r.ProviderUserID
		out.Phone = &phone
	}
	return out
}

// MyIdentities lists the member's sign-in methods, oldest first. Linking shares it.
type MyIdentities struct{ d Deps }

// NewMyIdentities returns the use case; the identities are auth's, so it needs no storage.
func NewMyIdentities(d Deps) *MyIdentities { return &MyIdentities{d: d} }

// Run lists the identities.
func (u *MyIdentities) Run(ctx context.Context, userID string) ([]MemberIdentity, error) {
	rows, err := u.d.Identities.Identities(ctx, userID)
	if err != nil {
		return nil, err
	}
	out := make([]MemberIdentity, len(rows))
	for i, r := range rows {
		out[i] = memberIdentityOf(r)
	}
	return out, nil
}
