package biz_test

import (
	"context"
	"crypto/rand"
	"encoding/base64"
	"errors"
	"io"
	"log/slog"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/pquerna/otp"
	"github.com/pquerna/otp/totp"

	"api/common/apperror"
	"api/common/clock"
	"api/common/reqctx"
	"api/component/audit"
	auditmem "api/component/audit/memory"
	"api/component/crypto"
	"api/component/hasher/argon2id"
	"api/component/tokenprovider"
	"api/internal/enum"
	"api/module/admin/biz"
	"api/module/admin/model"
)

type store struct {
	mu       sync.Mutex
	accounts map[string]*model.Account
	sessions map[string]*model.Session
	codes    map[string]map[string]bool // admin -> hash -> used
	steps    map[string]int64           // admin -> last accepted TOTP step
}

func (s *store) AccountByEmail(_ context.Context, email string) (*model.Account, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	for _, a := range s.accounts {
		if a.Email == email {
			c := *a
			return &c, nil
		}
	}
	return nil, nil
}

func (s *store) AccountByID(_ context.Context, id string) (*model.Account, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if a := s.accounts[id]; a != nil {
		c := *a
		return &c, nil
	}
	return nil, nil
}

func (s *store) SavePendingTotp(_ context.Context, id, enc string) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.accounts[id].TotpPendingEnc = &enc
	return nil
}

func (s *store) EnableTotp(_ context.Context, id, enc string, hashes []string, at time.Time) (*model.Account, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	a := s.accounts[id]
	a.TotpSecretEnc, a.TotpPendingEnc, a.TotpEnabledAt = &enc, nil, &at
	s.codes[id] = map[string]bool{}
	for _, h := range hashes {
		s.codes[id][h] = false
	}
	c := *a
	return &c, nil
}

func (s *store) UseRecoveryCode(_ context.Context, id, hash string, _ time.Time) (bool, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if used, ok := s.codes[id][hash]; ok && !used {
		s.codes[id][hash] = true
		return true, nil
	}
	return false, nil
}

func (s *store) CountFailure(_ context.Context, id string, now, floor time.Time) (int, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	a := s.accounts[id]
	if a.FailedWindowStart != nil && a.FailedWindowStart.After(floor) {
		a.FailedAttempts++
	} else {
		a.FailedAttempts, a.FailedWindowStart = 1, &now
	}
	return a.FailedAttempts, nil
}

func (s *store) Lock(_ context.Context, id string, until, _ time.Time) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	a := s.accounts[id]
	a.FailedAttempts, a.FailedWindowStart, a.LockedUntil = 0, nil, &until
	return nil
}

func (s *store) ClaimTotpStep(_ context.Context, id string, step int64) (bool, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.steps == nil {
		s.steps = map[string]int64{}
	}
	if last, ok := s.steps[id]; ok && last >= step {
		return false, nil
	}
	s.steps[id] = step
	return true, nil
}

func (s *store) CreateSession(_ context.Context, sess *model.Session, at time.Time) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.sessions[sess.ID] = sess
	a := s.accounts[sess.AdminID]
	a.FailedAttempts, a.FailedWindowStart, a.LockedUntil, a.LastSignInAt = 0, nil, nil, &at
	return nil
}

func (s *store) SessionByRefreshHash(_ context.Context, hash string) (*model.Session, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	for _, x := range s.sessions {
		if x.RefreshTokenHash == hash || (x.PreviousRefreshTokenHash != nil && *x.PreviousRefreshTokenHash == hash) {
			c := *x
			return &c, nil
		}
	}
	return nil, nil
}

func (s *store) RotateSession(_ context.Context, id, oldHash, newHash string, _ time.Time, _, _ string) (bool, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	x := s.sessions[id]
	if x == nil || x.RevokedAt != nil || x.RefreshTokenHash != oldHash {
		return false, nil
	}
	x.PreviousRefreshTokenHash, x.RefreshTokenHash = &oldHash, newHash
	return true, nil
}

func (s *store) RevokeSession(_ context.Context, id string, at time.Time) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	if x := s.sessions[id]; x != nil && x.RevokedAt == nil {
		x.RevokedAt = &at
	}
	return nil
}

func (s *store) RevokeOtherSessions(_ context.Context, adminID, keep string, at time.Time) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	for id, x := range s.sessions {
		if x.AdminID == adminID && id != keep && x.RevokedAt == nil {
			x.RevokedAt = &at
		}
	}
	return nil
}

func (s *store) ChangePassword(_ context.Context, adminID, keep, hash string, at time.Time) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	a := s.accounts[adminID]
	a.PasswordHash, a.MustChangePassword = hash, false
	for id, x := range s.sessions {
		if x.AdminID == adminID && id != keep && x.RevokedAt == nil {
			x.RevokedAt = &at
		}
	}
	return nil
}

func (s *store) LiveAccount(_ context.Context, adminID, sessionID string, now time.Time) (*model.Account, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	x := s.sessions[sessionID]
	if x == nil || x.AdminID != adminID || x.RevokedAt != nil || !x.ExpiresAt.After(now) {
		return nil, nil
	}
	a := s.accounts[adminID]
	if a == nil || a.Status != string(enum.AdminStatusActive) {
		return nil, nil
	}
	c := *a
	return &c, nil
}

type tokens struct{}

func (tokens) Issue(c tokenprovider.Claims, ttl time.Duration) (tokenprovider.Token, error) {
	return tokenprovider.Token{Value: c.Subject + "|" + c.SessionID + "|" + c.Audience, ExpiresAt: time.Now().Add(ttl)}, nil
}

func (tokens) Parse(tok, aud string) (tokenprovider.Claims, error) {
	p := strings.Split(tok, "|")
	if len(p) != 3 || p[2] != aud {
		return tokenprovider.Claims{}, tokenprovider.ErrInvalid
	}
	return tokenprovider.Claims{Subject: p[0], SessionID: p[1], Audience: p[2]}, nil
}

type rig struct {
	auth  *authFacade
	st    *store
	clk   *clock.Fixed
	audit *auditmem.Writer
}

const goodPassword = "correct horse battery"

func newRig(t *testing.T) *rig {
	t.Helper()
	key := make([]byte, 32)
	_, _ = rand.Read(key)
	cipher, err := crypto.NewAESGCM(base64.StdEncoding.EncodeToString(key))
	if err != nil {
		t.Fatal(err)
	}
	h := argon2id.New(argon2id.Params{Memory: 1024, Time: 1, Threads: 1, SaltLen: 16, KeyLen: 32})
	hash, _ := h.Hash(goodPassword)
	now := time.Date(2026, 5, 1, 10, 0, 0, 0, time.UTC)
	r := &rig{
		st: &store{
			accounts: map[string]*model.Account{
				"a1": {ID: "a1", Email: "boss@app.test", PasswordHash: hash, Role: "admin", Status: string(enum.AdminStatusActive)},
				"m1": {ID: "m1", Email: "mod@app.test", PasswordHash: hash, Role: "moderator", Status: string(enum.AdminStatusActive)},
			},
			sessions: map[string]*model.Session{}, codes: map[string]map[string]bool{},
		},
		clk: clock.NewFixed(now), audit: auditmem.New(),
	}
	r.auth = newAuthFacade(r.st, biz.Deps{
		Hasher: h, Tokens: tokens{}, Cipher: cipher, Audit: r.audit, Clock: r.clk,
		Log: slog.New(slog.NewTextHandler(io.Discard, nil)),
	})
	return r
}

func codeOf(t *testing.T, err error) string {
	t.Helper()
	var e *apperror.Error
	if !errors.As(err, &e) {
		t.Fatalf("not an apperror: %v", err)
	}
	return e.Code
}

func totpNow(t *testing.T, secret string, at time.Time) string {
	t.Helper()
	c, err := totp.GenerateCodeCustom(secret, at, totp.ValidateOpts{Period: 30, Digits: otp.DigitsSix, Algorithm: otp.AlgorithmSHA1})
	if err != nil {
		t.Fatal(err)
	}
	return c
}

// enrol walks sign-in → setup → confirm and returns the secret and the first session.
func (r *rig) enrol(t *testing.T, email string) (string, biz.Session) {
	t.Helper()
	ctx := t.Context()
	in, err := r.auth.SignIn(ctx, email, goodPassword)
	if err != nil || !in.TotpSetupRequired || in.ChallengeID == "" {
		t.Fatalf("sign in: %+v %v", in, err)
	}
	setup, err := r.auth.TotpSetup(ctx, in.ChallengeID)
	if err != nil || setup.Secret == "" || !strings.HasPrefix(setup.OtpauthURI, "otpauth://totp/") {
		t.Fatalf("setup: %+v %v", setup, err)
	}
	sess, err := r.auth.TotpConfirm(ctx, in.ChallengeID, totpNow(t, setup.Secret, r.clk.Now()))
	if err != nil {
		t.Fatal(err)
	}
	return setup.Secret, sess
}

func TestFirstSignInEnrolsTotp(t *testing.T) {
	r := newRig(t)
	secret, sess := r.enrol(t, "boss@app.test")
	if secret == "" || sess.AccessToken == "" || sess.RefreshToken == "" || len(sess.RecoveryCodes) != model.RecoveryCodeCount {
		t.Fatalf("%+v", sess)
	}
	if !sess.Admin.TotpEnabled || sess.Admin.Role != "admin" || len(sess.Admin.Permissions) == 0 {
		t.Fatalf("%+v", sess.Admin)
	}
	if want := r.clk.Now().Add(model.SessionTTL); !sess.RefreshTokenExpiresAt.Equal(want) {
		t.Fatalf("session end %s want %s", sess.RefreshTokenExpiresAt, want)
	}
	if _, err := r.auth.TotpSetup(t.Context(), mustChallenge(t, r, "boss@app.test")); err == nil {
		t.Fatal("an enrolled admin gets a verify challenge, which setup must refuse")
	}
	if !hasAction(r.audit.Events(), model.ActionTotpEnrolled) || !hasAction(r.audit.Events(), model.ActionSignIn) {
		t.Fatalf("audit %+v", r.audit.Events())
	}
}

func mustChallenge(t *testing.T, r *rig, email string) string {
	t.Helper()
	in, err := r.auth.SignIn(t.Context(), email, goodPassword)
	if err != nil {
		t.Fatal(err)
	}
	return in.ChallengeID
}

func hasAction(evs []audit.Event, action string) bool {
	for _, e := range evs {
		if e.Action == action {
			return true
		}
	}
	return false
}

func TestSignInPasswordAndTotp(t *testing.T) {
	t.Run("password then authenticator code", func(t *testing.T) {
		r := newRig(t)
		secret, _ := r.enrol(t, "boss@app.test")
		in, err := r.auth.SignIn(t.Context(), " BOSS@app.test ", goodPassword)
		if err != nil || in.TotpSetupRequired || !in.TotpRequired {
			t.Fatalf("%+v %v", in, err)
		}
		// The enrolment spent this step's code (ACC-82): it cannot sign in again.
		if _, err := r.auth.VerifyTotp(t.Context(), in.ChallengeID, totpNow(t, secret, r.clk.Now())); codeOf(t, err) != apperror.CodeInvalidTotp {
			t.Fatalf("the enrolment code replayed: %v", err)
		}
		r.clk.Advance(30 * time.Second)
		sess, err := r.auth.VerifyTotp(t.Context(), in.ChallengeID, totpNow(t, secret, r.clk.Now()))
		if err != nil || sess.AccessToken == "" || len(sess.RecoveryCodes) != 0 {
			t.Fatalf("%+v %v", sess, err)
		}
		if _, err := r.auth.VerifyTotp(t.Context(), in.ChallengeID, totpNow(t, secret, r.clk.Now())); codeOf(t, err) != apperror.CodeInvalidTotp {
			t.Fatalf("a TOTP step is single-use (ACC-82): %v", err)
		}
		if _, err := r.auth.VerifyTotp(t.Context(), in.ChallengeID, totpNow(t, secret, r.clk.Now().Add(30*time.Second))); err != nil {
			t.Fatalf("one step of drift is allowed: %v", err)
		}
		if _, err := r.auth.VerifyTotp(t.Context(), in.ChallengeID, totpNow(t, secret, r.clk.Now().Add(5*time.Minute))); codeOf(t, err) != apperror.CodeInvalidTotp {
			t.Fatalf("a code from far away must fail: %v", err)
		}
	})
	t.Run("wrong password, unknown and disabled accounts answer the same", func(t *testing.T) {
		r := newRig(t)
		r.st.accounts["m1"].Status = string(enum.AdminStatusDisabled)
		for _, c := range [][2]string{{"boss@app.test", "wrong password!!"}, {"nobody@app.test", goodPassword}, {"mod@app.test", goodPassword}} {
			_, err := r.auth.SignIn(t.Context(), c[0], c[1])
			var e *apperror.Error
			if !errors.As(err, &e) || e.Code != apperror.CodeInvalidCredentials || e.Status != 401 {
				t.Fatalf("%v: %v", c, err)
			}
		}
	})
	t.Run("a recovery code works once", func(t *testing.T) {
		r := newRig(t)
		_, first := r.enrol(t, "boss@app.test")
		rc := first.RecoveryCodes[0]
		in, _ := r.auth.SignIn(t.Context(), "boss@app.test", goodPassword)
		if _, err := r.auth.VerifyTotp(t.Context(), in.ChallengeID, strings.ToUpper(rc)); err != nil {
			t.Fatalf("recovery code (case/dash tolerant): %v", err)
		}
		if _, err := r.auth.VerifyTotp(t.Context(), in.ChallengeID, rc); codeOf(t, err) != apperror.CodeInvalidTotp {
			t.Fatalf("recovery code reuse: %v", err)
		}
	})
	t.Run("5 failures lock the account, even for the right code", func(t *testing.T) {
		r := newRig(t)
		secret, _ := r.enrol(t, "boss@app.test")
		for i := 1; i <= 4; i++ {
			if _, err := r.auth.SignIn(t.Context(), "boss@app.test", "wrong password!!"); codeOf(t, err) != apperror.CodeInvalidCredentials {
				t.Fatalf("failure %d: %v", i, err)
			}
		}
		_, err := r.auth.SignIn(t.Context(), "boss@app.test", "wrong password!!")
		var e *apperror.Error
		if !errors.As(err, &e) || e.Code != apperror.CodeAdminLocked {
			t.Fatalf("5th failure must lock: %v", err)
		}
		if _, err := r.auth.SignIn(t.Context(), "boss@app.test", goodPassword); codeOf(t, err) != apperror.CodeAdminLocked {
			t.Fatalf("locked even with the right password: %v", err)
		}
		_ = secret
		if !hasAction(r.audit.Events(), model.ActionLocked) {
			t.Fatal("lock is audited")
		}
		r.clk.Advance(model.LockDuration + time.Second)
		if _, err := r.auth.SignIn(t.Context(), "boss@app.test", goodPassword); err != nil {
			t.Fatalf("the lock ends: %v", err)
		}
	})
	t.Run("failures older than the window do not add up", func(t *testing.T) {
		r := newRig(t)
		r.enrol(t, "boss@app.test")
		for range 4 {
			_, _ = r.auth.SignIn(t.Context(), "boss@app.test", "wrong password!!")
		}
		r.clk.Advance(model.FailureWindow + time.Minute)
		if _, err := r.auth.SignIn(t.Context(), "boss@app.test", "wrong password!!"); codeOf(t, err) != apperror.CodeInvalidCredentials {
			t.Fatalf("a stale window restarts the count: %v", err)
		}
	})
	t.Run("challenge purpose and expiry", func(t *testing.T) {
		r := newRig(t)
		in, _ := r.auth.SignIn(t.Context(), "boss@app.test", goodPassword) // enrol purpose
		if _, err := r.auth.VerifyTotp(t.Context(), in.ChallengeID, "123456"); codeOf(t, err) != apperror.CodeChallengeExpired {
			t.Fatalf("an enrol challenge cannot verify: %v", err)
		}
		if _, err := r.auth.VerifyTotp(t.Context(), "garbage", "123456"); codeOf(t, err) != apperror.CodeChallengeExpired {
			t.Fatal(err)
		}
		if _, err := r.auth.TotpConfirm(t.Context(), in.ChallengeID, "123456"); codeOf(t, err) != apperror.CodeChallengeExpired {
			t.Fatalf("confirm before setup: %v", err)
		}
	})
}

func TestAdminSessions(t *testing.T) {
	t.Run("refresh rotates and keeps the session end; reuse revokes", func(t *testing.T) {
		r := newRig(t)
		_, s := r.enrol(t, "boss@app.test")
		r.clk.Advance(time.Hour)
		n, err := r.auth.Refresh(t.Context(), s.RefreshToken)
		if err != nil || n.RefreshToken == s.RefreshToken || !n.RefreshTokenExpiresAt.Equal(s.RefreshTokenExpiresAt) {
			t.Fatalf("%+v %v", n, err)
		}
		if _, err := r.auth.Refresh(t.Context(), s.RefreshToken); codeOf(t, err) != apperror.CodeSessionRevoked {
			t.Fatalf("reuse: %v", err)
		}
		if _, err := r.auth.Refresh(t.Context(), n.RefreshToken); codeOf(t, err) != apperror.CodeSessionRevoked {
			t.Fatalf("session is revoked after a reuse: %v", err)
		}
	})
	t.Run("refresh after the 12 h end is refused", func(t *testing.T) {
		r := newRig(t)
		_, s := r.enrol(t, "boss@app.test")
		r.clk.Advance(model.SessionTTL + time.Minute)
		if _, err := r.auth.Refresh(t.Context(), s.RefreshToken); codeOf(t, err) != apperror.CodeSessionRevoked {
			t.Fatal(err)
		}
	})
	t.Run("validate: live session ok, sign out ends it, disabled admin refused", func(t *testing.T) {
		r := newRig(t)
		_, s := r.enrol(t, "boss@app.test")
		a, err := r.auth.ValidateAdminToken(t.Context(), s.AccessToken)
		if err != nil || a.AdminID != "a1" || a.Role != "admin" {
			t.Fatalf("%+v %v", a, err)
		}
		r.st.accounts["a1"].Status = string(enum.AdminStatusDisabled)
		if _, err := r.auth.ValidateAdminToken(t.Context(), s.AccessToken); err == nil {
			t.Fatal("a disabled admin must be refused on the next request")
		}
		r.st.accounts["a1"].Status = string(enum.AdminStatusActive)
		if err := r.auth.SignOut(t.Context(), a); err != nil {
			t.Fatal(err)
		}
		if _, err := r.auth.ValidateAdminToken(t.Context(), s.AccessToken); codeOf(t, err) != apperror.CodeSessionRevoked {
			t.Fatalf("after sign out: %v", err)
		}
	})
	t.Run("a member token is not an admin token", func(t *testing.T) {
		r := newRig(t)
		if _, err := r.auth.ValidateAdminToken(t.Context(), "a1|s1|member"); err == nil {
			t.Fatal("wrong audience accepted")
		}
	})
	t.Run("a temporary password limits the token to change-password", func(t *testing.T) {
		r := newRig(t)
		r.st.accounts["a1"].MustChangePassword = true
		_, s := r.enrol(t, "boss@app.test")
		if _, err := r.auth.ValidateAdminToken(t.Context(), s.AccessToken); codeOf(t, err) != apperror.CodePasswordChangeRequired {
			t.Fatalf("%v", err)
		}
		if _, err := r.auth.ValidateAdminTokenAllowTemporary(t.Context(), s.AccessToken); err != nil {
			t.Fatal(err)
		}
	})
	t.Run("change password: wrong current counts a failure, weak refused, others revoked", func(t *testing.T) {
		r := newRig(t)
		secret, s1 := r.enrol(t, "boss@app.test")
		in, _ := r.auth.SignIn(t.Context(), "boss@app.test", goodPassword)
		s2, _ := r.auth.VerifyTotp(t.Context(), in.ChallengeID, totpNow(t, secret, r.clk.Now()))
		cur, _ := r.auth.ValidateAdminToken(t.Context(), s1.AccessToken)
		if err := r.auth.ChangePassword(t.Context(), cur, "not the password", "another long password"); codeOf(t, err) != apperror.CodeInvalidCredentials {
			t.Fatal(err)
		}
		if err := r.auth.ChangePassword(t.Context(), cur, goodPassword, "short"); codeOf(t, err) != apperror.CodeWeakPassword {
			t.Fatal(err)
		}
		if err := r.auth.ChangePassword(t.Context(), cur, goodPassword, "another long password"); err != nil {
			t.Fatal(err)
		}
		if _, err := r.auth.ValidateAdminToken(t.Context(), s1.AccessToken); err != nil {
			t.Fatalf("the current session stays: %v", err)
		}
		if _, err := r.auth.ValidateAdminToken(t.Context(), s2.AccessToken); err == nil {
			t.Fatal("the other session must end")
		}
		if _, err := r.auth.SignIn(t.Context(), "boss@app.test", goodPassword); codeOf(t, err) != apperror.CodeInvalidCredentials {
			t.Fatal("the old password must stop working")
		}
	})
	t.Run("password strength", func(t *testing.T) {
		if biz.AssertStrongPassword("elevenchars") == nil {
			t.Fatal("11 characters is weak")
		}
		if err := biz.AssertStrongPassword("twelve chars"); err != nil {
			t.Fatal(err)
		}
	})
}

func TestPermissionDenied(t *testing.T) {
	// RBAC is a table: the moderator is a strict subset of the admin (admin.md).
	mod, adm := enum.RoleName("moderator"), enum.RoleName("admin")
	for _, p := range enum.RolePermissions[mod] {
		if !adm.Grants(p) {
			t.Errorf("admin lacks the moderator permission %s", p)
		}
	}
	for _, p := range []enum.PermissionKey{enum.PermissionKeyUserBan, enum.PermissionKeyAppConfigWrite, enum.PermissionKeyAdminWrite, enum.PermissionKeyAuditRead, enum.PermissionKeyUserReadPrivate} {
		if mod.Grants(p) {
			t.Errorf("a moderator must not hold %s", p)
		}
		if !adm.Grants(p) {
			t.Errorf("an admin must hold %s", p)
		}
	}
	if enum.RoleName("ghost").Grants(enum.PermissionKeyUserRead) {
		t.Error("an unknown role grants nothing")
	}
	_ = reqctx.Admin{}
}

// authFacade groups the sign-in use cases under the names the tests use.
type authFacade struct {
	signIn         *biz.SignIn
	verify         *biz.VerifyTotp
	setup          *biz.TotpSetup
	confirm        *biz.TotpConfirm
	refresh        *biz.Refresh
	signOut        *biz.SignOut
	change         *biz.ChangePassword
	validateTokens *biz.ValidateToken
}

func newAuthFacade(st *store, d biz.Deps) *authFacade {
	return &authFacade{
		signIn: biz.NewSignIn(st, d), verify: biz.NewVerifyTotp(st, d), setup: biz.NewTotpSetup(st, d),
		confirm: biz.NewTotpConfirm(st, d), refresh: biz.NewRefresh(st, d), signOut: biz.NewSignOut(st, d),
		change: biz.NewChangePassword(st, d), validateTokens: biz.NewValidateToken(st, d),
	}
}

func (a *authFacade) SignIn(ctx context.Context, email, pw string) (biz.SignInResult, error) {
	return a.signIn.Run(ctx, email, pw)
}
func (a *authFacade) VerifyTotp(ctx context.Context, ch, code string) (biz.Session, error) {
	return a.verify.Run(ctx, ch, code)
}
func (a *authFacade) TotpSetup(ctx context.Context, ch string) (biz.TotpSetupResult, error) {
	return a.setup.Run(ctx, ch)
}
func (a *authFacade) TotpConfirm(ctx context.Context, ch, code string) (biz.Session, error) {
	return a.confirm.Run(ctx, ch, code)
}
func (a *authFacade) Refresh(ctx context.Context, tok string) (biz.Session, error) {
	return a.refresh.Run(ctx, tok)
}
func (a *authFacade) SignOut(ctx context.Context, ad reqctx.Admin) error {
	return a.signOut.Run(ctx, ad)
}
func (a *authFacade) ChangePassword(ctx context.Context, ad reqctx.Admin, cur, next string) error {
	return a.change.Run(ctx, ad, cur, next)
}
func (a *authFacade) ValidateAdminToken(ctx context.Context, tok string) (reqctx.Admin, error) {
	return a.validateTokens.ValidateAdminToken(ctx, tok)
}
func (a *authFacade) ValidateAdminTokenAllowTemporary(ctx context.Context, tok string) (reqctx.Admin, error) {
	return a.validateTokens.ValidateAdminTokenAllowTemporary(ctx, tok)
}
