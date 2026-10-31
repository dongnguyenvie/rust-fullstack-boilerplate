package biz

import (
	"context"

	"api/internal/enum"
)

// LinkAppleIdentity links an Apple identity; the code is exchanged as on sign-in (ACC-17, ACC-21).
type LinkAppleIdentity struct {
	d      Deps
	linker identityLinker
}

// NewLinkAppleIdentity returns the use case.
func NewLinkAppleIdentity(_ LinkIdentityStore, d Deps) *LinkAppleIdentity {
	return &LinkAppleIdentity{d: d, linker: identityLinker{d}}
}

// Run verifies the token, links the identity and stores the grant.
func (u *LinkAppleIdentity) Run(ctx context.Context, userID, identityToken, rawNonce, authorizationCode string) (MemberIdentity, error) {
	v, err := u.d.Accounts.VerifyApple(ctx, identityToken, rawNonce)
	if err != nil {
		return MemberIdentity{}, err
	}
	identity, err := u.linker.link(ctx, userID, enum.AuthProviderApple, v)
	if err != nil {
		return MemberIdentity{}, err
	}
	if authorizationCode != "" && v.Audience != "" {
		u.d.Accounts.StoreAppleGrant(ctx, v.Subject, authorizationCode, v.Audience)
	}
	return identity, nil
}
