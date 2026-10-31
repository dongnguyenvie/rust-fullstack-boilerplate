package biz

import (
	"context"
	"errors"
	"strings"
	"time"

	"api/common/ids"
	"api/internal/enum"
	"api/module/auth/model"
	"api/module/auth/port"
)

// ErrConflict is returned by storage for a unique violation (two first sign-ins raced).
var ErrConflict = errors.New("auth: unique violation")

// BanListChecker answers whether any identity value is on the ban list (ACC-70). Moderation
// provides it (HF-3.4).
type BanListChecker interface {
	IsBanned(ctx context.Context, q port.BanListQuery) (bool, error)
}

// SanctionAppeals gives the appeal fields of a ban or suspension refusal (MOD-81).
type SanctionAppeals interface {
	ForUser(ctx context.Context, userID string) (port.AppealOffer, error)
	ForBanList(ctx context.Context, q port.BanListQuery) (port.AppealOffer, error)
}

// SignInStore finds and creates members and identities.
type SignInStore interface {
	// FindIdentity returns the identity and its member, or nil.
	FindIdentity(ctx context.Context, provider, subject string) (*model.Identity, *model.Member, error)
	// FindMemberByVerifiedEmail returns the member owning a verified identity with this email, or nil.
	FindMemberByVerifiedEmail(ctx context.Context, email string) (*model.Member, error)
	CreateIdentity(ctx context.Context, i model.Identity) error
	SetMemberName(ctx context.Context, userID, name string) error
	// CreateMember inserts the member, its identity and the consent rows in one transaction.
	CreateMember(ctx context.Context, m model.Member, i model.Identity, c ConsentRecord) error
}

// SignInContext is the consent, device and client of a sign-in.
type SignInContext struct {
	Consent *ConsentVersions
	Device  port.DeviceInput
	Meta    port.ClientMeta
}

type verifiedSignIn struct {
	provider      enum.AuthProvider
	subject       string
	email         *string
	emailVerified bool
	name          *string
}

// VerifyEmailOtp signs in with an email code.
func (s *Service) VerifyEmailOtp(ctx context.Context, challengeID, code string, sc SignInContext) (port.AuthPayload, error) {
	email, err := s.verifyOtp(ctx, otpKindEmail, challengeID, code)
	if err != nil {
		return port.AuthPayload{}, err
	}
	return s.signIn(ctx, verifiedSignIn{provider: enum.AuthProviderEmail, subject: email, email: &email, emailVerified: true}, sc, false)
}

// VerifyPhoneOtp signs in with an SMS code (ACC-152).
func (s *Service) VerifyPhoneOtp(ctx context.Context, challengeID, code string, sc SignInContext) (port.AuthPayload, error) {
	phone, err := s.verifyOtp(ctx, otpKindPhone, challengeID, code)
	if err != nil {
		return port.AuthPayload{}, err
	}
	return s.signIn(ctx, verifiedSignIn{provider: enum.AuthProviderPhone, subject: phone}, sc, false)
}

// SignInWithGoogle signs in with a Google id token.
func (s *Service) SignInWithGoogle(ctx context.Context, idToken string, sc SignInContext) (port.AuthPayload, error) {
	v, err := s.VerifyGoogle(ctx, idToken)
	if err != nil {
		return port.AuthPayload{}, err
	}
	return s.signIn(ctx, fromVerified(enum.AuthProviderGoogle, v), sc, false)
}

// SignInWithFacebook signs in with a Facebook token (ACC-170..174).
func (s *Service) SignInWithFacebook(ctx context.Context, token string, kind enum.FacebookTokenKind, nonce string, sc SignInContext) (port.AuthPayload, error) {
	v, err := s.VerifyFacebook(ctx, token, kind, nonce)
	if err != nil {
		return port.AuthPayload{}, err
	}
	return s.signIn(ctx, fromVerified(enum.AuthProviderFacebook, v), sc, false)
}

// SignInWithApple signs in with an Apple identity token; Apple sends the name on the first sign-in only.
func (s *Service) SignInWithApple(ctx context.Context, identityToken, rawNonce, givenName, familyName, authorizationCode string, sc SignInContext) (port.AuthPayload, error) {
	v, err := s.VerifyApple(ctx, identityToken, rawNonce)
	if err != nil {
		return port.AuthPayload{}, err
	}
	in := fromVerified(enum.AuthProviderApple, v)
	in.name = nil
	if name := strings.TrimSpace(strings.Join(nonEmpty(givenName, familyName), " ")); name != "" {
		in.name = &name
	}
	payload, err := s.signIn(ctx, in, sc, false)
	if err != nil {
		return port.AuthPayload{}, err
	}
	if authorizationCode != "" && v.Audience != "" {
		s.StoreAppleGrant(ctx, v.Subject, authorizationCode, v.Audience)
	}
	return payload, nil
}

func nonEmpty(values ...string) []string {
	out := values[:0:0]
	for _, v := range values {
		if v != "" {
			out = append(out, v)
		}
	}
	return out
}

func fromVerified(p enum.AuthProvider, v port.VerifiedIdentity) verifiedSignIn {
	return verifiedSignIn{provider: p, subject: v.Subject, email: v.Email, emailVerified: v.EmailVerified, name: v.Name}
}

// providerSubject is `google:<sub>` / `apple:<sub>` / `facebook:<id>` (ACC-70).
func providerSubject(p enum.AuthProvider, subject string) string {
	return strings.ToLower(string(p)) + ":" + subject
}

func (s *Service) signIn(ctx context.Context, v verifiedSignIn, sc SignInContext, retried bool) (port.AuthPayload, error) {
	q := port.BanListQuery{}
	if v.email != nil {
		q.Email = model.CanonicalEmail(*v.email)
	}
	switch v.provider {
	case enum.AuthProviderPhone:
		q.Phone = v.subject
	case enum.AuthProviderEmail:
	default:
		q.Subject = providerSubject(v.provider, v.subject)
	}
	banned, err := s.BanList.IsBanned(ctx, q)
	if err != nil {
		return port.AuthPayload{}, err
	}
	if banned {
		return port.AuthPayload{}, s.withAppeal(ctx, model.ErrAccountBanned, func() (port.AppealOffer, error) {
			return s.Appeals.ForBanList(ctx, q)
		})
	}

	member, isNew, err := s.resolveMember(ctx, v, sc)
	if errors.Is(err, ErrConflict) {
		// Two first sign-ins raced; the loser finds the winner's rows on the second pass.
		if retried {
			return port.AuthPayload{}, model.ErrIdentityInUse
		}
		return s.signIn(ctx, v, sc, true)
	}
	if err != nil {
		return port.AuthPayload{}, err
	}
	sess, err := s.createSession(ctx, member.ID, sc.Device, sc.Meta)
	if err != nil {
		return port.AuthPayload{}, err
	}
	if isNew {
		method := strings.ToLower(string(v.provider))
		// The member and the session exist: a lost auth.signedUp (analytics only) must not fail
		// the sign-in. TODO(HF-5.12): publish it in the transaction that creates the member.
		if err := s.Events.Publish(ctx, model.TopicSignedUp, model.SignedUpEvent{UserID: member.ID, Method: method}); err != nil {
			s.Log.ErrorContext(ctx, "auth: auth.signedUp not stored", "userId", member.ID, "err", err)
		}
		s.Analytics.Capture(member.ID, "signed_up", map[string]any{"method": method})
	}
	needsConsent := false
	if !isNew {
		has, err := s.HasCurrentConsent(ctx, member.ID)
		if err != nil {
			return port.AuthPayload{}, err
		}
		needsConsent = !has
	}
	s.Log.InfoContext(ctx, "member_sign_in", "userId", member.ID, "provider", v.provider, "new", isNew)
	return port.AuthPayload{
		AccessToken: sess.access.Value, RefreshToken: sess.refreshToken, AccessTokenExpiresAt: sess.access.ExpiresAt,
		User: toAuthUser(member), IsNewUser: isNew, NeedsConsent: needsConsent,
	}, nil
}

// resolveMember finds the member of the identity, links by verified email (ACC-15), or creates
// one (ACC-10). A Facebook email never links (ACC-174): an unknown Facebook identity whose email
// belongs to a member is refused with IDENTITY_IN_USE, by the check below for an email identity
// and by the unique users.email (ErrConflict twice in signIn) for user.email.
func (s *Service) resolveMember(ctx context.Context, v verifiedSignIn, sc SignInContext) (*model.Member, bool, error) {
	identity, member, err := s.Store.FindIdentity(ctx, string(v.provider), v.subject)
	if err != nil {
		return nil, false, err
	}
	if member == nil && v.email != nil && v.provider == enum.AuthProviderFacebook {
		owner, err := s.Store.FindMemberByVerifiedEmail(ctx, *v.email)
		if err != nil {
			return nil, false, err
		}
		if owner != nil {
			return nil, false, model.ErrIdentityInUse
		}
	}
	if member == nil && v.email != nil && v.emailVerified && v.provider != enum.AuthProviderFacebook {
		if member, err = s.Store.FindMemberByVerifiedEmail(ctx, *v.email); err != nil {
			return nil, false, err
		}
	}
	now := s.Clock.Now()
	if member != nil {
		if member.Status == string(enum.MemberStatusDeleted) {
			return nil, false, s.refuseDeleted(ctx, member, now)
		}
		if err := s.assertAllowed(ctx, member, now); err != nil {
			return nil, false, err
		}
		if identity == nil {
			if err := s.Store.CreateIdentity(ctx, newIdentity(member.ID, v, now)); err != nil {
				return nil, false, err
			}
		}
		if member.Name == nil && v.name != nil {
			if err := s.Store.SetMemberName(ctx, member.ID, *v.name); err != nil {
				return nil, false, err
			}
			member.Name = v.name
		}
		return member, false, nil
	}

	// ACC-25: no member row without the current consent.
	if err := s.assertCurrentConsent(ctx, sc.Consent); err != nil {
		return nil, false, err
	}
	isPhone := v.provider == enum.AuthProviderPhone
	if v.email == nil && !isPhone {
		return nil, false, model.ErrInvalidIDToken
	}
	id := ids.New()
	// ACC-152: a phone-only member has no email; users.email is required and unique.
	email := model.PhoneUserEmail(id)
	if v.email != nil {
		email = *v.email
	}
	m := model.Member{ID: id, Email: email, Name: v.name, Status: string(enum.MemberStatusOnboarding), CreatedAt: now, UpdatedAt: now}
	if isPhone {
		m.Phone = &v.subject
	}
	consent := ConsentRecord{
		UserID: id, Versions: *sc.Consent, Meta: sc.Meta, Platform: string(sc.Device.Platform),
	}
	if sc.Device.AppVersion != nil {
		consent.AppVersion = *sc.Device.AppVersion
	}
	if err := s.Store.CreateMember(ctx, m, newIdentity(id, v, now), consent); err != nil {
		return nil, false, err
	}
	return &m, true, nil
}

func newIdentity(userID string, v verifiedSignIn, now time.Time) model.Identity {
	return model.Identity{
		ID: ids.New(), UserID: userID, Provider: string(v.provider), ProviderUserID: v.subject,
		Email: v.email, EmailVerified: v.emailVerified, CreatedAt: now, UpdatedAt: now,
	}
}

// assertAllowed is the status refusal; a ban or suspension also carries the appeal fields (MOD-81).
func (s *Service) assertAllowed(ctx context.Context, m *model.Member, now time.Time) error {
	err := assertSignInAllowed(m, now)
	if errors.Is(err, model.ErrAccountBanned) || errors.Is(err, model.ErrAccountSuspended) {
		return s.withAppeal(ctx, err, func() (port.AppealOffer, error) { return s.Appeals.ForUser(ctx, m.ID) })
	}
	return err
}

// withAppeal adds the appeal offer to a refusal. A failed lookup never changes the refusal; the
// screen then offers no appeal this time.
func (s *Service) withAppeal(ctx context.Context, err error, load func() (port.AppealOffer, error)) error {
	var refusal = asAppError(err)
	offer, lerr := load()
	if lerr != nil {
		s.Log.WarnContext(ctx, "appeal_offer_failed", "err", lerr)
		return refusal
	}
	return refusal.WithExtra("appealStatus", offer.AppealStatus).
		WithExtra("reasonCategory", offer.ReasonCategory).
		WithExtra("appealToken", offer.AppealToken)
}

// refuseDeleted answers ACCOUNT_PENDING_DELETION with a restore token for restoreAccount (ACC-62).
func (s *Service) refuseDeleted(ctx context.Context, m *model.Member, now time.Time) error {
	purgeAt := now
	switch {
	case m.PurgeAfter != nil:
		purgeAt = *m.PurgeAfter
	case m.DeletedAt != nil:
		purgeAt = m.DeletedAt.Add(model.DeletionGraceDays * 24 * time.Hour)
	default:
		purgeAt = now.Add(model.DeletionGraceDays * 24 * time.Hour)
	}
	var token any
	if m.PurgedAt == nil && purgeAt.After(now) {
		if t, err := s.issueRestoreToken(ctx, m.ID); err == nil {
			token = t
		} else {
			// The client cannot offer restore this time; signing in again retries.
			s.Log.WarnContext(ctx, "auth: restore token not issued", "err", err)
		}
	}
	return model.ErrAccountPendingDeletion.WithExtra("purgeAt", purgeAt.UTC()).WithExtra("restoreToken", token)
}
