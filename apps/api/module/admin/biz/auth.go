// Package biz holds the admin module's use cases: staff sign-in (password + TOTP), sessions,
// accounts, the audit log, the metrics dashboard and the member console.
package biz

import (
	"context"
	"log/slog"
	"sync"
	"time"

	"api/common/apperror"
	"api/common/clock"
	"api/common/ids"
	"api/common/reqctx"
	"api/component/audit"
	"api/component/crypto"
	"api/component/hasher"
	"api/component/tokenprovider"
	"api/internal/enum"
	"api/module/admin/model"
)

// Deps are the components the use cases share.
type Deps struct {
	Hasher hasher.Hasher
	Tokens tokenprovider.Provider
	Cipher crypto.Cipher
	Audit  audit.Writer
	Clock  clock.Clock
	Log    *slog.Logger
	// Tx, when set, runs an account change and its audit row in one transaction (ADM-3).
	Tx Tx
}

// Tx runs fn in a database transaction: the store and audit calls made with the ctx fn receives
// commit together or not at all.
type Tx interface {
	InTx(ctx context.Context, fn func(ctx context.Context) error) error
}

// AuthStore is the persistence of sign-in and sessions.
type AuthStore interface {
	// AccountByEmail and AccountByID return nil, nil for an unknown account.
	AccountByEmail(ctx context.Context, email string) (*model.Account, error)
	AccountByID(ctx context.Context, id string) (*model.Account, error)
	SavePendingTotp(ctx context.Context, id, secretEnc string) error
	// EnableTotp replaces the recovery codes and activates the pending secret in one transaction.
	EnableTotp(ctx context.Context, id, secretEnc string, codeHashes []string, at time.Time) (*model.Account, error)
	// UseRecoveryCode marks an unused code used; false when none matched.
	UseRecoveryCode(ctx context.Context, adminID, codeHash string, at time.Time) (bool, error)
	// CountFailure adds one failed password or TOTP in one statement (ADM-15) and returns the new
	// count: it restarts at 1 when the window started at or before windowFloor (or never).
	CountFailure(ctx context.Context, id string, now, windowFloor time.Time) (int, error)
	// Lock locks the account until until and clears the failure count.
	Lock(ctx context.Context, id string, until, at time.Time) error
	// ClaimTotpStep stores step as the last accepted TOTP step when it is later than the stored
	// one; false when it is not, which refuses a replayed code (ACC-82).
	ClaimTotpStep(ctx context.Context, id string, step int64) (bool, error)
	// CreateSession stores s and resets the failure counters and last sign-in of its admin.
	CreateSession(ctx context.Context, s *model.Session, at time.Time) error
	// SessionByRefreshHash finds the session whose current or previous refresh hash matches.
	SessionByRefreshHash(ctx context.Context, hash string) (*model.Session, error)
	// RotateSession swaps oldHash for newHash while the session is unrevoked; false if it moved.
	RotateSession(ctx context.Context, id, oldHash, newHash string, at time.Time, ip, ua string) (bool, error)
	RevokeSession(ctx context.Context, id string, at time.Time) error
	// RevokeOtherSessions revokes every live session of adminID except keepID.
	RevokeOtherSessions(ctx context.Context, adminID, keepID string, at time.Time) error
	// ChangePassword stores the hash, clears must-change and revokes the other sessions.
	ChangePassword(ctx context.Context, adminID, keepSessionID, hash string, at time.Time) error
	// LiveAccount returns the admin of a session that is unrevoked and unexpired, or nil.
	LiveAccount(ctx context.Context, adminID, sessionID string, now time.Time) (*model.Account, error)
}

// Auth is staff sign-in, sessions and password changes (ACC-80..85).
type Auth struct {
	store     AuthStore
	d         Deps
	dummyOnce sync.Once
	dummy     string
}

// NewAuth returns the sign-in use cases.
func NewAuth(store AuthStore, d Deps) *Auth { return &Auth{store: store, d: d} }

// Me is the signed-in admin as the console needs it.
type Me struct {
	ID                 string   `json:"id"`
	Email              string   `json:"email"`
	Role               string   `json:"role"`
	Permissions        []string `json:"permissions" doc:"resource:verb keys the role grants; the server decides, the UI only hides"`
	TotpEnabled        bool     `json:"totpEnabled"`
	MustChangePassword bool     `json:"mustChangePassword"`
}

// Session is an access token with its refresh token.
type Session struct {
	AccessToken           string    `json:"accessToken"`
	AccessTokenExpiresAt  time.Time `json:"accessTokenExpiresAt"`
	RefreshToken          string    `json:"refreshToken"`
	RefreshTokenExpiresAt time.Time `json:"refreshTokenExpiresAt" doc:"Absolute end of the session (12 h after sign-in)"`
	Admin                 Me        `json:"admin"`
	RecoveryCodes         []string  `json:"recoveryCodes,omitempty" doc:"Shown once, only when the authenticator was just confirmed"`
}

// SignInResult is step 1 of the sign-in.
type SignInResult struct {
	TotpRequired      bool   `json:"totpRequired" doc:"Always true: TOTP is mandatory (ACC-82)"`
	TotpSetupRequired bool   `json:"totpSetupRequired" doc:"No authenticator yet: call totp/setup then totp/confirm"`
	MustChange        bool   `json:"mustChangePassword"`
	ChallengeID       string `json:"challengeId" doc:"Five-minute token for the TOTP steps"`
}

// TotpSetup is the secret of a new authenticator.
type TotpSetup struct {
	OtpauthURI string `json:"otpauthUri"`
	Secret     string `json:"secret"`
}

// MeOf maps an account.
func MeOf(a *model.Account) Me {
	perms := make([]string, 0, len(enum.RolePermissions[enum.RoleName(a.Role)]))
	for _, p := range enum.RolePermissions[enum.RoleName(a.Role)] {
		perms = append(perms, string(p))
	}
	return Me{
		ID: a.ID, Email: a.Email, Role: a.Role, Permissions: perms,
		TotpEnabled: a.TotpEnabledAt != nil, MustChangePassword: a.MustChangePassword,
	}
}

func (s *Auth) record(ctx context.Context, e audit.Event) {
	ip, ua := clientOf(ctx)
	e.ActorIP, e.UserAgent = ip, ua
	e.EntityType = model.EntityAdminAccount
	if e.CreatedAt.IsZero() {
		e.CreatedAt = s.d.Clock.Now()
	}
	if err := s.d.Audit.Write(ctx, e); err != nil {
		s.d.Log.ErrorContext(ctx, "admin audit write failed", "action", e.Action, "err", err)
	}
}

func (s *Auth) dummyHash() string {
	s.dummyOnce.Do(func() {
		tok, _ := randomToken()
		s.dummy, _ = s.d.Hasher.Hash(tok)
	})
	return s.dummy
}

// SignIn checks the password and returns the challenge for the TOTP step. An unknown, disabled
// or wrong account all answer INVALID_CREDENTIALS after the same work (no account probing).
func (s *Auth) SignIn(ctx context.Context, email, password string) (SignInResult, error) {
	email = normalizeEmail(email)
	admin, err := s.store.AccountByEmail(ctx, email)
	if err != nil {
		return SignInResult{}, apperror.Internal(err)
	}
	if admin == nil || admin.Status != string(enum.AdminStatusActive) {
		_, _ = s.d.Hasher.Verify(password, s.dummyHash())
		e := audit.Event{Action: model.ActionSignInFailed, AfterState: map[string]string{"reason": "unknown_account"}}
		if admin != nil {
			e.EntityID, e.AfterState = admin.ID, map[string]string{"reason": "disabled"}
		}
		s.record(ctx, e)
		return SignInResult{}, model.ErrInvalidCredentials
	}
	if err := s.assertNotLocked(admin); err != nil {
		return SignInResult{}, err
	}
	if ok, _ := s.d.Hasher.Verify(password, admin.PasswordHash); !ok {
		return SignInResult{}, s.registerFailure(ctx, admin, "password")
	}
	purpose := model.PurposeVerify
	if !admin.TotpEnrolled() {
		purpose = model.PurposeEnrol
	}
	challenge, err := s.signChallenge(admin.ID, purpose)
	if err != nil {
		return SignInResult{}, apperror.Internal(err)
	}
	return SignInResult{
		TotpRequired: true, TotpSetupRequired: purpose == model.PurposeEnrol,
		MustChange: admin.MustChangePassword, ChallengeID: challenge,
	}, nil
}

// VerifyTotp is step 2 for an enrolled admin: an authenticator code or one recovery code.
func (s *Auth) VerifyTotp(ctx context.Context, challenge, code string) (Session, error) {
	admin, err := s.adminForChallenge(ctx, challenge, model.PurposeVerify)
	if err != nil {
		return Session{}, err
	}
	if err := s.assertNotLocked(admin); err != nil {
		return Session{}, err
	}
	ok := false
	if admin.TotpSecretEnc != nil {
		secret, err := s.d.Cipher.Decrypt(*admin.TotpSecretEnc)
		if err != nil {
			return Session{}, apperror.Internal(err)
		}
		if ok, err = s.claimCode(ctx, admin.ID, secret, code); err != nil {
			return Session{}, err
		}
	}
	if !ok {
		used, err := s.store.UseRecoveryCode(ctx, admin.ID, recoveryHash(code), s.d.Clock.Now())
		if err != nil {
			return Session{}, apperror.Internal(err)
		}
		ok = used
	}
	if !ok {
		return Session{}, s.registerFailure(ctx, admin, "totp")
	}
	return s.startSession(ctx, admin)
}

// TotpSetup makes a fresh secret for the first sign-in; it is active only after TotpConfirm.
func (s *Auth) TotpSetup(ctx context.Context, challenge string) (TotpSetup, error) {
	admin, err := s.adminForChallenge(ctx, challenge, model.PurposeEnrol)
	if err != nil {
		return TotpSetup{}, err
	}
	if admin.TotpEnabledAt != nil {
		return TotpSetup{}, model.ErrTotpAlreadyEnrolled
	}
	secret, uri, err := newSecret(admin.Email)
	if err != nil {
		return TotpSetup{}, apperror.Internal(err)
	}
	enc, err := s.d.Cipher.Encrypt(secret)
	if err != nil {
		return TotpSetup{}, apperror.Internal(err)
	}
	if err := s.store.SavePendingTotp(ctx, admin.ID, enc); err != nil {
		return TotpSetup{}, apperror.Internal(err)
	}
	return TotpSetup{OtpauthURI: uri, Secret: secret}, nil
}

// TotpConfirm activates the authenticator, issues the recovery codes (shown once) and the first
// session.
func (s *Auth) TotpConfirm(ctx context.Context, challenge, code string) (Session, error) {
	admin, err := s.adminForChallenge(ctx, challenge, model.PurposeEnrol)
	if err != nil {
		return Session{}, err
	}
	if err := s.assertNotLocked(admin); err != nil {
		return Session{}, err
	}
	if admin.TotpEnabledAt != nil {
		return Session{}, model.ErrTotpAlreadyEnrolled
	}
	if admin.TotpPendingEnc == nil {
		return Session{}, model.ErrChallengeExpired
	}
	secret, err := s.d.Cipher.Decrypt(*admin.TotpPendingEnc)
	if err != nil {
		return Session{}, apperror.Internal(err)
	}
	ok, err := s.claimCode(ctx, admin.ID, secret, code)
	if err != nil {
		return Session{}, err
	}
	if !ok {
		return Session{}, s.registerFailure(ctx, admin, "totp")
	}
	codes := make([]string, model.RecoveryCodeCount)
	hashes := make([]string, model.RecoveryCodeCount)
	for i := range codes {
		if codes[i], err = newRecoveryCode(); err != nil {
			return Session{}, apperror.Internal(err)
		}
		hashes[i] = recoveryHash(codes[i])
	}
	now := s.d.Clock.Now()
	updated, err := s.store.EnableTotp(ctx, admin.ID, *admin.TotpPendingEnc, hashes, now)
	if err != nil {
		return Session{}, apperror.Internal(err)
	}
	s.record(ctx, audit.Event{ActorID: admin.ID, EntityID: admin.ID, Action: model.ActionTotpEnrolled})
	session, err := s.startSession(ctx, updated)
	if err != nil {
		return Session{}, err
	}
	session.RecoveryCodes = codes
	return session, nil
}

// Refresh rotates the refresh token. The session end stays where it was (ACC-84); a reused
// (previous) token revokes the session.
func (s *Auth) Refresh(ctx context.Context, refreshToken string) (Session, error) {
	hash := refreshHash(refreshToken)
	sess, err := s.store.SessionByRefreshHash(ctx, hash)
	if err != nil {
		return Session{}, apperror.Internal(err)
	}
	if sess == nil {
		return Session{}, model.ErrSessionRevoked
	}
	now := s.d.Clock.Now()
	if sess.RefreshTokenHash != hash {
		_ = s.store.RevokeSession(ctx, sess.ID, now)
		return Session{}, model.ErrSessionRevoked
	}
	admin, err := s.store.AccountByID(ctx, sess.AdminID)
	if err != nil {
		return Session{}, apperror.Internal(err)
	}
	if sess.RevokedAt != nil || !sess.ExpiresAt.After(now) || admin == nil || admin.Status != string(enum.AdminStatusActive) {
		return Session{}, model.ErrSessionRevoked
	}
	next, err := randomToken()
	if err != nil {
		return Session{}, apperror.Internal(err)
	}
	ip, ua := clientOf(ctx)
	rotated, err := s.store.RotateSession(ctx, sess.ID, hash, refreshHash(next), now, ip, ua)
	if err != nil {
		return Session{}, apperror.Internal(err)
	}
	if !rotated {
		return Session{}, model.ErrSessionRevoked
	}
	access, err := s.signAccess(admin.ID, sess.ID)
	if err != nil {
		return Session{}, apperror.Internal(err)
	}
	return Session{
		AccessToken: access.Value, AccessTokenExpiresAt: access.ExpiresAt,
		RefreshToken: next, RefreshTokenExpiresAt: sess.ExpiresAt, Admin: MeOf(admin),
	}, nil
}

// SignOut revokes the session of the request.
func (s *Auth) SignOut(ctx context.Context, a reqctx.Admin) error {
	if err := s.store.RevokeSession(ctx, a.SessionID, s.d.Clock.Now()); err != nil {
		return apperror.Internal(err)
	}
	s.record(ctx, audit.Event{ActorID: a.AdminID, EntityID: a.AdminID, Action: model.ActionSignOut})
	return nil
}

// Me is the account of the request.
func (s *Auth) Me(ctx context.Context, adminID string) (Me, error) {
	admin, err := s.store.AccountByID(ctx, adminID)
	if err != nil {
		return Me{}, apperror.Internal(err)
	}
	if admin == nil {
		return Me{}, model.ErrNotFound
	}
	return MeOf(admin), nil
}

// ChangePassword checks the current password, then ends every other session of the admin.
func (s *Auth) ChangePassword(ctx context.Context, a reqctx.Admin, current, next string) error {
	admin, err := s.store.AccountByID(ctx, a.AdminID)
	if err != nil {
		return apperror.Internal(err)
	}
	if admin == nil {
		return model.ErrNotFound
	}
	if ok, _ := s.d.Hasher.Verify(current, admin.PasswordHash); !ok {
		return s.registerFailure(ctx, admin, "password")
	}
	if err := AssertStrongPassword(next); err != nil {
		return err
	}
	hash, err := s.d.Hasher.Hash(next)
	if err != nil {
		return apperror.Internal(err)
	}
	if err := s.store.ChangePassword(ctx, admin.ID, a.SessionID, hash, s.d.Clock.Now()); err != nil {
		return apperror.Internal(err)
	}
	s.record(ctx, audit.Event{ActorID: admin.ID, EntityID: admin.ID, Action: model.ActionPasswordChange})
	return nil
}

// ValidateAdminToken implements middleware.AdminValidator: the token proves who and which
// session; the account (still active, authenticator enrolled) and the session (not revoked or
// expired) are read live, so a disabled admin or a role change applies on the next request.
// An admin on a temporary password is refused (ADM-20); ValidateAdminTokenAllowTemporary is for
// the operations such an admin may call.
func (s *Auth) ValidateAdminToken(ctx context.Context, token string) (reqctx.Admin, error) {
	return s.validate(ctx, token, false)
}

// ValidateAdminTokenAllowTemporary is ValidateAdminToken for me, sign-out and change-password.
func (s *Auth) ValidateAdminTokenAllowTemporary(ctx context.Context, token string) (reqctx.Admin, error) {
	return s.validate(ctx, token, true)
}

func (s *Auth) validate(ctx context.Context, token string, allowTemporary bool) (reqctx.Admin, error) {
	claims, err := s.d.Tokens.Parse(token, tokenprovider.AudienceAdmin)
	if err != nil || claims.Subject == "" || claims.SessionID == "" {
		return reqctx.Admin{}, apperror.Unauthenticated("invalid or expired token")
	}
	admin, err := s.store.LiveAccount(ctx, claims.Subject, claims.SessionID, s.d.Clock.Now())
	if err != nil {
		return reqctx.Admin{}, apperror.Internal(err)
	}
	if admin == nil || admin.TotpEnabledAt == nil {
		return reqctx.Admin{}, model.ErrSessionRevoked
	}
	if admin.MustChangePassword && !allowTemporary {
		return reqctx.Admin{}, model.ErrPasswordChangeRequired
	}
	return reqctx.Admin{AdminID: admin.ID, SessionID: claims.SessionID, Role: admin.Role}, nil
}

// AssertStrongPassword refuses a password under the minimum length.
func AssertStrongPassword(password string) error {
	if len([]rune(password)) < model.PasswordMinLength {
		return model.ErrWeakPassword
	}
	return nil
}

func (s *Auth) startSession(ctx context.Context, admin *model.Account) (Session, error) {
	now := s.d.Clock.Now()
	refresh, err := randomToken()
	if err != nil {
		return Session{}, apperror.Internal(err)
	}
	ip, ua := clientOf(ctx)
	sess := &model.Session{
		ID: ids.New(), AdminID: admin.ID, RefreshTokenHash: refreshHash(refresh),
		ExpiresAt: now.Add(model.SessionTTL), LastUsedAt: now, IP: ptr(ip), UserAgent: ptr(ua), CreatedAt: now,
	}
	if err := s.store.CreateSession(ctx, sess, now); err != nil {
		return Session{}, apperror.Internal(err)
	}
	s.record(ctx, audit.Event{ActorID: admin.ID, EntityID: admin.ID, Action: model.ActionSignIn})
	access, err := s.signAccess(admin.ID, sess.ID)
	if err != nil {
		return Session{}, apperror.Internal(err)
	}
	return Session{
		AccessToken: access.Value, AccessTokenExpiresAt: access.ExpiresAt,
		RefreshToken: refresh, RefreshTokenExpiresAt: sess.ExpiresAt, Admin: MeOf(admin),
	}, nil
}

func (s *Auth) signAccess(adminID, sessionID string) (tokenprovider.Token, error) {
	now := s.d.Clock.Now()
	return s.d.Tokens.Issue(tokenprovider.Claims{
		Subject: adminID, SessionID: sessionID, Audience: tokenprovider.AudienceAdmin, IssuedAt: now,
	}, model.AccessTTL)
}

// signChallenge carries the purpose in the SessionID claim: a challenge has no session.
func (s *Auth) signChallenge(adminID string, purpose model.ChallengePurpose) (string, error) {
	t, err := s.d.Tokens.Issue(tokenprovider.Claims{
		Subject: adminID, SessionID: string(purpose), Audience: model.ChallengeAudience, IssuedAt: s.d.Clock.Now(),
	}, model.ChallengeTTL)
	return t.Value, err
}

func (s *Auth) adminForChallenge(ctx context.Context, challenge string, purpose model.ChallengePurpose) (*model.Account, error) {
	claims, err := s.d.Tokens.Parse(challenge, model.ChallengeAudience)
	if err != nil || claims.SessionID != string(purpose) {
		return nil, model.ErrChallengeExpired
	}
	admin, err := s.store.AccountByID(ctx, claims.Subject)
	if err != nil {
		return nil, apperror.Internal(err)
	}
	if admin == nil || admin.Status != string(enum.AdminStatusActive) {
		return nil, model.ErrChallengeExpired
	}
	return admin, nil
}

func (s *Auth) assertNotLocked(a *model.Account) error {
	if a.LockedUntil != nil && a.LockedUntil.After(s.d.Clock.Now()) {
		return model.Locked(*a.LockedUntil)
	}
	return nil
}

// claimCode checks an authenticator code and claims its time step (ACC-82): a code for the last
// accepted step or an earlier one is refused like a wrong code.
func (s *Auth) claimCode(ctx context.Context, adminID, secret, code string) (bool, error) {
	step, ok := verifyCode(secret, code, s.d.Clock.Now())
	if !ok {
		return false, nil
	}
	claimed, err := s.store.ClaimTotpStep(ctx, adminID, step)
	if err != nil {
		return false, apperror.Internal(err)
	}
	return claimed, nil
}

// registerFailure counts a failed password or TOTP (ACC-83) atomically (ADM-15), locks at the
// limit and returns the refusal to send.
func (s *Auth) registerFailure(ctx context.Context, admin *model.Account, step string) error {
	now := s.d.Clock.Now()
	failed, err := s.store.CountFailure(ctx, admin.ID, now, now.Add(-model.FailureWindow))
	if err != nil {
		return apperror.Internal(err)
	}
	locked := failed >= model.MaxFailures
	var lockedUntil time.Time
	if locked {
		lockedUntil = now.Add(model.LockDuration)
		if err := s.store.Lock(ctx, admin.ID, lockedUntil, now); err != nil {
			return apperror.Internal(err)
		}
	}
	action := model.ActionSignInFailed
	if locked {
		action = model.ActionLocked
	}
	s.record(ctx, audit.Event{
		ActorID: admin.ID, EntityID: admin.ID, Action: action,
		AfterState: map[string]any{"step": step, "failedAttempts": failed},
	})
	switch {
	case locked:
		s.d.Log.WarnContext(ctx, "admin_locked", "adminId", admin.ID)
		return model.Locked(lockedUntil)
	case step == "password":
		return model.ErrInvalidCredentials
	default:
		return model.ErrInvalidTotp
	}
}
