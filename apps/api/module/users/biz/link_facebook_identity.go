package biz

import (
	"context"

	"api/internal/enum"
)

// LinkFacebookIdentity links a Facebook identity (ACC-176).
type LinkFacebookIdentity struct {
	d      Deps
	linker identityLinker
}

// NewLinkFacebookIdentity returns the use case.
func NewLinkFacebookIdentity(_ LinkIdentityStore, d Deps) *LinkFacebookIdentity {
	return &LinkFacebookIdentity{d: d, linker: identityLinker{d}}
}

// Run verifies the token and links the identity.
func (u *LinkFacebookIdentity) Run(ctx context.Context, userID, token string, kind enum.FacebookTokenKind, nonce string) (MemberIdentity, error) {
	v, err := u.d.Accounts.VerifyFacebook(ctx, token, kind, nonce)
	if err != nil {
		return MemberIdentity{}, err
	}
	return u.linker.link(ctx, userID, enum.AuthProviderFacebook, v)
}
