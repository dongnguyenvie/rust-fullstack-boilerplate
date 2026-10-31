package biz

import (
	"context"

	"api/internal/enum"
)

// LinkGoogleIdentity links a Google identity (ACC-21).
type LinkGoogleIdentity struct {
	d      Deps
	linker identityLinker
}

// NewLinkGoogleIdentity returns the use case.
func NewLinkGoogleIdentity(_ LinkIdentityStore, d Deps) *LinkGoogleIdentity {
	return &LinkGoogleIdentity{d: d, linker: identityLinker{d}}
}

// Run verifies the token and links the identity.
func (u *LinkGoogleIdentity) Run(ctx context.Context, userID, idToken string) (MemberIdentity, error) {
	v, err := u.d.Accounts.VerifyGoogle(ctx, idToken)
	if err != nil {
		return MemberIdentity{}, err
	}
	return u.linker.link(ctx, userID, enum.AuthProviderGoogle, v)
}
