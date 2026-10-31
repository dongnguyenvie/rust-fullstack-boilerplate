package biz

import (
	"context"
	"errors"

	"api/common/ids"
	"api/internal/enum"
	authport "api/module/auth/port"
	"api/module/users/model"
)

// LinkIdentityStore is what linking needs from storage (the identities are auth's).
type LinkIdentityStore interface{}

// identityLinker is the shared step of the three link use cases: one identity per provider
// (ACC-20): already linked to this member is returned as is; linked to another member, or the
// member has another of the provider: IDENTITY_IN_USE; on the ban list: ACCOUNT_BANNED (ACC-72).
type identityLinker struct{ d Deps }

func (l identityLinker) link(ctx context.Context, userID string, provider enum.AuthProvider, v authport.VerifiedIdentity) (MemberIdentity, error) {
	q := authport.BanListQuery{Subject: providerSubject(string(provider), v.Subject)}
	if v.Email != nil {
		q.Email = canonicalEmail(*v.Email)
	}
	banned, err := l.d.BanList.IsBanned(ctx, q)
	if err != nil {
		return MemberIdentity{}, err
	}
	if banned {
		return MemberIdentity{}, model.ErrAccountBanned
	}
	existing, err := l.d.Identities.IdentityBySubject(ctx, string(provider), v.Subject)
	if err != nil {
		return MemberIdentity{}, err
	}
	if existing != nil && existing.UserID != userID {
		return MemberIdentity{}, model.ErrIdentityInUse
	}
	if existing == nil {
		now := l.d.Clock.Now()
		err := l.d.Identities.CreateIdentity(ctx, authport.UserIdentity{
			ID: ids.New(), UserID: userID, Provider: string(provider), ProviderUserID: v.Subject,
			Email: v.Email, EmailVerified: v.EmailVerified, CreatedAt: now, UpdatedAt: now,
		})
		if errors.Is(err, authport.ErrIdentityConflict) {
			return MemberIdentity{}, model.ErrIdentityInUse
		}
		if err != nil {
			return MemberIdentity{}, err
		}
	}
	rows, err := NewMyIdentities(l.d).Run(ctx, userID)
	if err != nil {
		return MemberIdentity{}, err
	}
	for _, r := range rows {
		if r.Provider == provider {
			return r, nil
		}
	}
	return MemberIdentity{}, model.ErrNotFound
}
