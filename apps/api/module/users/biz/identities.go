package biz

import (
	"context"
	"errors"
	"time"

	"api/common/ids"
	"api/internal/enum"
	authport "api/module/auth/port"
	"api/module/users/model"
)

// ErrConflict is returned by storage for a unique violation.
var ErrConflict = errors.New("users: unique violation")

// IdentityStore reads and changes the member's identities.
type IdentityStore interface {
	ListIdentities(ctx context.Context, userID string) ([]model.Identity, error)
	FindIdentityBySubject(ctx context.Context, provider, subject string) (*model.Identity, error)
	CreateIdentity(ctx context.Context, i model.Identity) error
	// UnlinkIdentity removes the identity under the member's identities lock, keeps users.email
	// and users.phone in line (ACC-23, ACC-152) and returns the removed row; LAST_IDENTITY when it
	// is the only one, NOT_FOUND when it is not the member's.
	UnlinkIdentity(ctx context.Context, userID, identityID string) (*model.Identity, error)
	// EmailTaken reports the address on another member's identity or row.
	EmailTaken(ctx context.Context, userID, email string) (bool, error)
	// PhoneTaken reports the number on another member's phone identity.
	PhoneTaken(ctx context.Context, userID, phone string) (bool, error)
	// SetEmailIdentity adds or replaces the email identity and sets users.email (ACC-47, ACC-48);
	// it returns the previous address and the member's locale.
	SetEmailIdentity(ctx context.Context, userID, email string, now time.Time) (previous, locale string, err error)
	// SetPhoneIdentity adds or replaces the phone identity and sets users.phone (ACC-157); it
	// returns the previous number ("" for a first phone) and the member's locale.
	SetPhoneIdentity(ctx context.Context, userID, phone string, now time.Time) (previous, locale string, err error)
}

// MemberIdentity is one linked sign-in method.
type MemberIdentity struct {
	ID        string            `json:"id"`
	Provider  enum.AuthProvider `json:"provider"`
	Email     *string           `json:"email"`
	Phone     *string           `json:"phone" doc:"E.164, PHONE identity only"`
	CreatedAt time.Time         `json:"createdAt"`
}

// MyIdentities lists the member's sign-in methods, oldest first.
func (s *Service) MyIdentities(ctx context.Context, userID string) ([]MemberIdentity, error) {
	rows, err := s.Store.ListIdentities(ctx, userID)
	if err != nil {
		return nil, err
	}
	out := make([]MemberIdentity, len(rows))
	for i, r := range rows {
		out[i] = MemberIdentity{ID: r.ID, Provider: enum.AuthProvider(r.Provider), Email: r.Email, CreatedAt: r.CreatedAt}
		if r.Provider == string(enum.AuthProviderPhone) {
			phone := r.ProviderUserID
			out[i].Phone = &phone
		}
	}
	return out, nil
}

// LinkGoogleIdentity links a Google identity (ACC-21).
func (s *Service) LinkGoogleIdentity(ctx context.Context, userID, idToken string) (MemberIdentity, error) {
	v, err := s.Accounts.VerifyGoogle(ctx, idToken)
	if err != nil {
		return MemberIdentity{}, err
	}
	return s.link(ctx, userID, enum.AuthProviderGoogle, v)
}

// LinkFacebookIdentity links a Facebook identity (ACC-176).
func (s *Service) LinkFacebookIdentity(ctx context.Context, userID, token string, kind enum.FacebookTokenKind, nonce string) (MemberIdentity, error) {
	v, err := s.Accounts.VerifyFacebook(ctx, token, kind, nonce)
	if err != nil {
		return MemberIdentity{}, err
	}
	return s.link(ctx, userID, enum.AuthProviderFacebook, v)
}

// LinkAppleIdentity links an Apple identity; the code is exchanged as on sign-in (ACC-17, ACC-21).
func (s *Service) LinkAppleIdentity(ctx context.Context, userID, identityToken, rawNonce, authorizationCode string) (MemberIdentity, error) {
	v, err := s.Accounts.VerifyApple(ctx, identityToken, rawNonce)
	if err != nil {
		return MemberIdentity{}, err
	}
	identity, err := s.link(ctx, userID, enum.AuthProviderApple, v)
	if err != nil {
		return MemberIdentity{}, err
	}
	if authorizationCode != "" && v.Audience != "" {
		s.Accounts.StoreAppleGrant(ctx, v.Subject, authorizationCode, v.Audience)
	}
	return identity, nil
}

// link is one identity per provider (ACC-20): already linked to this member is returned as is;
// linked to another member, or the member has another of the provider: IDENTITY_IN_USE; on the
// ban list: ACCOUNT_BANNED (ACC-72).
func (s *Service) link(ctx context.Context, userID string, provider enum.AuthProvider, v authport.VerifiedIdentity) (MemberIdentity, error) {
	q := authport.BanListQuery{Subject: providerSubject(string(provider), v.Subject)}
	if v.Email != nil {
		q.Email = canonicalEmail(*v.Email)
	}
	banned, err := s.BanList.IsBanned(ctx, q)
	if err != nil {
		return MemberIdentity{}, err
	}
	if banned {
		return MemberIdentity{}, model.ErrAccountBanned
	}
	existing, err := s.Store.FindIdentityBySubject(ctx, string(provider), v.Subject)
	if err != nil {
		return MemberIdentity{}, err
	}
	if existing != nil && existing.UserID != userID {
		return MemberIdentity{}, model.ErrIdentityInUse
	}
	if existing == nil {
		now := s.Clock.Now()
		err := s.Store.CreateIdentity(ctx, model.Identity{
			ID: ids.New(), UserID: userID, Provider: string(provider), ProviderUserID: v.Subject,
			Email: v.Email, EmailVerified: v.EmailVerified, CreatedAt: now, UpdatedAt: now,
		})
		if errors.Is(err, ErrConflict) {
			return MemberIdentity{}, model.ErrIdentityInUse
		}
		if err != nil {
			return MemberIdentity{}, err
		}
	}
	rows, err := s.MyIdentities(ctx, userID)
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

// UnlinkIdentity removes a sign-in method (ACC-22); an unlinked Apple identity gives its grant
// back to Apple too (ACC-63).
func (s *Service) UnlinkIdentity(ctx context.Context, userID, identityID string) error {
	removed, err := s.Store.UnlinkIdentity(ctx, userID, identityID)
	if err != nil {
		return err
	}
	if removed.RefreshTokenEnc != nil && removed.ClientID != nil {
		s.scheduleAppleRevoke(ctx, *removed.RefreshTokenEnc, *removed.ClientID)
	}
	return nil
}
