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
	usersport "api/module/users/port"
)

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

// SignInStore finds and creates identities and the consent rows of a new account.
type SignInStore interface {
	sessionWriter
	HasCurrentConsentStore
	// InTx runs fn in a transaction (a savepoint inside one), so the member, its identity, its
	// consents and the signedUp event commit together (ENG-489).
	InTx(ctx context.Context, fn func(ctx context.Context) error) error
	// FindIdentity returns the identity, or nil.
	FindIdentity(ctx context.Context, provider, subject string) (*model.Identity, error)
	// FindIdentityByVerifiedEmail returns the identity with this verified email, or nil.
	FindIdentityByVerifiedEmail(ctx context.Context, email string) (*model.Identity, error)
	CreateIdentity(ctx context.Context, i model.Identity) error
	// CreateConsents appends the Terms and Privacy rows of a new account.
	CreateConsents(ctx context.Context, c ConsentRecord) error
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

func fromVerified(p enum.AuthProvider, v port.VerifiedIdentity) verifiedSignIn {
	return verifiedSignIn{provider: p, subject: v.Subject, email: v.Email, emailVerified: v.EmailVerified, name: v.Name}
}

// providerSubject is `google:<sub>` / `apple:<sub>` / `facebook:<id>` (ACC-70).
func providerSubject(p enum.AuthProvider, subject string) string {
	return strings.ToLower(string(p)) + ":" + subject
}

// signer is the sign-in flow the verify and provider use cases share: the ban list, finding or
// creating the member, the session and the consent standing.
type signer struct {
	store    SignInStore
	d        Deps
	sessions sessionIssuer
	consents consents
}

func newSigner(store SignInStore, d Deps) signer {
	return signer{store: store, d: d, sessions: sessionIssuer{d}, consents: consents{d: d, store: store}}
}

func (s signer) signIn(ctx context.Context, v verifiedSignIn, sc SignInContext, retried bool) (port.AuthPayload, error) {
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
	banned, err := s.d.BanList.IsBanned(ctx, q)
	if err != nil {
		return port.AuthPayload{}, err
	}
	if banned {
		return port.AuthPayload{}, s.withAppeal(ctx, model.ErrAccountBanned, func() (port.AppealOffer, error) {
			return s.d.Appeals.ForBanList(ctx, q)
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
	sess, err := s.sessions.create(ctx, s.store, member.ID, sc.Device, sc.Meta)
	if err != nil {
		return port.AuthPayload{}, err
	}
	if isNew {
		s.d.Analytics.Capture(member.ID, "signed_up", map[string]any{"method": strings.ToLower(string(v.provider))})
	}
	needsConsent := false
	if !isNew {
		has, err := s.consents.has(ctx, member.ID)
		if err != nil {
			return port.AuthPayload{}, err
		}
		needsConsent = !has
	}
	s.d.Log.InfoContext(ctx, "member_sign_in", "userId", member.ID, "provider", v.provider, "new", isNew)
	return port.AuthPayload{
		AccessToken: sess.access.Value, RefreshToken: sess.refreshToken, AccessTokenExpiresAt: sess.access.ExpiresAt,
		User: toAuthUser(member), IsNewUser: isNew, NeedsConsent: needsConsent,
	}, nil
}

// resolveMember finds the member of the identity, links by verified email (ACC-15), or creates
// one (ACC-10). A Facebook email never links (ACC-174): an unknown Facebook identity whose email
// belongs to a member is refused with IDENTITY_IN_USE, by the check below for an email identity
// and by the unique users.email (ErrConflict twice in signIn) for user.email.
func (s signer) resolveMember(ctx context.Context, v verifiedSignIn, sc SignInContext) (*usersport.AuthMember, bool, error) {
	identity, member, err := s.findIdentity(ctx, string(v.provider), v.subject)
	if err != nil {
		return nil, false, err
	}
	if member == nil && v.email != nil && v.provider == enum.AuthProviderFacebook {
		owner, err := s.memberByVerifiedEmail(ctx, *v.email)
		if err != nil {
			return nil, false, err
		}
		if owner != nil {
			return nil, false, model.ErrIdentityInUse
		}
	}
	if member == nil && v.email != nil && v.emailVerified && v.provider != enum.AuthProviderFacebook {
		if member, err = s.memberByVerifiedEmail(ctx, *v.email); err != nil {
			return nil, false, err
		}
	}
	now := s.d.Clock.Now()
	if member != nil {
		if member.Status == string(enum.MemberStatusDeleted) {
			return nil, false, s.refuseDeleted(ctx, member, now)
		}
		if err := s.assertAllowed(ctx, member, now); err != nil {
			return nil, false, err
		}
		if identity == nil {
			if err := s.store.CreateIdentity(ctx, newIdentity(member.ID, v, now)); err != nil {
				return nil, false, err
			}
		}
		if member.Name == nil && v.name != nil {
			if err := s.d.Members.SetName(ctx, member.ID, *v.name); err != nil {
				return nil, false, err
			}
			member.Name = v.name
		}
		return member, false, nil
	}
	return s.createMember(ctx, v, sc, now)
}

func (s signer) findIdentity(ctx context.Context, provider, subject string) (*model.Identity, *usersport.AuthMember, error) {
	identity, err := s.store.FindIdentity(ctx, provider, subject)
	if err != nil || identity == nil {
		return nil, nil, err
	}
	member, err := s.d.Members.Find(ctx, identity.UserID)
	return identity, member, err
}

func (s signer) memberByVerifiedEmail(ctx context.Context, email string) (*usersport.AuthMember, error) {
	identity, err := s.store.FindIdentityByVerifiedEmail(ctx, email)
	if err != nil || identity == nil {
		return nil, err
	}
	return s.d.Members.Find(ctx, identity.UserID)
}

// createMember inserts the member, its identity and the consent rows in one transaction and
// publishes auth.signedUp in it (ENG-489, D5): a lost event (analytics only) never fails the
// sign-in, since its own savepoint rolls back alone.
func (s signer) createMember(ctx context.Context, v verifiedSignIn, sc SignInContext, now time.Time) (*usersport.AuthMember, bool, error) {
	// ACC-25: no member row without the current consent.
	if err := s.consents.assertCurrent(ctx, sc.Consent); err != nil {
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
	m := usersport.AuthMember{ID: id, Email: email, Name: v.name, Status: string(enum.MemberStatusOnboarding), CreatedAt: now, UpdatedAt: now}
	if isPhone {
		m.Phone = &v.subject
	}
	consent := ConsentRecord{UserID: id, Versions: *sc.Consent, Meta: sc.Meta, Platform: string(sc.Device.Platform)}
	if sc.Device.AppVersion != nil {
		consent.AppVersion = *sc.Device.AppVersion
	}
	err := s.store.InTx(ctx, func(ctx context.Context) error {
		if err := s.d.Members.Create(ctx, m); err != nil {
			return err
		}
		if err := s.store.CreateIdentity(ctx, newIdentity(id, v, now)); err != nil {
			return err
		}
		if err := s.store.CreateConsents(ctx, consent); err != nil {
			return err
		}
		event := model.SignedUpEvent{UserID: id, Method: strings.ToLower(string(v.provider))}
		if perr := s.store.InTx(ctx, func(ctx context.Context) error {
			return s.d.Events.Publish(ctx, model.TopicSignedUp, event)
		}); perr != nil {
			s.d.Log.ErrorContext(ctx, "auth: auth.signedUp not stored", "userId", id, "err", perr)
		}
		return nil
	})
	if err != nil {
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
func (s signer) assertAllowed(ctx context.Context, m *usersport.AuthMember, now time.Time) error {
	err := assertSignInAllowed(m, now)
	if errors.Is(err, model.ErrAccountBanned) || errors.Is(err, model.ErrAccountSuspended) {
		return s.withAppeal(ctx, err, func() (port.AppealOffer, error) { return s.d.Appeals.ForUser(ctx, m.ID) })
	}
	return err
}

// withAppeal adds the appeal offer to a refusal. A failed lookup never changes the refusal; the
// screen then offers no appeal this time.
func (s signer) withAppeal(ctx context.Context, err error, load func() (port.AppealOffer, error)) error {
	refusal := asAppError(err)
	offer, lerr := load()
	if lerr != nil {
		s.d.Log.WarnContext(ctx, "appeal_offer_failed", "err", lerr)
		return refusal
	}
	return refusal.WithExtra("appealStatus", offer.AppealStatus).
		WithExtra("reasonCategory", offer.ReasonCategory).
		WithExtra("appealToken", offer.AppealToken)
}

// refuseDeleted answers ACCOUNT_PENDING_DELETION with a restore token for restoreAccount (ACC-62).
func (s signer) refuseDeleted(ctx context.Context, m *usersport.AuthMember, now time.Time) error {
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
		if t, err := issueRestoreToken(ctx, s.d, m.ID); err == nil {
			token = t
		} else {
			// The client cannot offer restore this time; signing in again retries.
			s.d.Log.WarnContext(ctx, "auth: restore token not issued", "err", err)
		}
	}
	return model.ErrAccountPendingDeletion.WithExtra("purgeAt", purgeAt.UTC()).WithExtra("restoreToken", token)
}
