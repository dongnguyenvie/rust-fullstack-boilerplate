package biz_test

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"fmt"
	"io"
	"log/slog"
	"sync"
	"testing"
	"time"

	"api/common/apperror"
	"api/common/clock"
	"api/common/reqctx"
	"api/component/cache"
	"api/component/cache/memory"
	eventsmem "api/component/events/memory"
	"api/component/mailer/templates"
	"api/component/observability"
	"api/component/ratelimit"
	"api/component/tokenprovider"
	"api/internal/enum"
	"api/module/auth/biz"
	"api/module/auth/model"
	"api/module/auth/port"
	usersport "api/module/users/port"
)

// ---- fakes ----

type fakeStore struct {
	mu          sync.Mutex
	members     map[string]*usersport.AuthMember
	identities  []model.Identity
	sessions    map[string]*model.Session
	consents    map[string]bool
	maxSessions int
	createErr   error
}

func newStore() *fakeStore {
	return &fakeStore{members: map[string]*usersport.AuthMember{}, sessions: map[string]*model.Session{}, consents: map[string]bool{}}
}

func (f *fakeStore) InTx(ctx context.Context, fn func(ctx context.Context) error) error {
	return fn(ctx)
}

func (f *fakeStore) FindIdentity(_ context.Context, provider, subject string) (*model.Identity, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	for i := range f.identities {
		if f.identities[i].Provider == provider && f.identities[i].ProviderUserID == subject {
			id := f.identities[i]
			return &id, nil
		}
	}
	return nil, nil
}

func (f *fakeStore) FindIdentityByVerifiedEmail(_ context.Context, email string) (*model.Identity, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	for _, i := range f.identities {
		if i.EmailVerified && i.Email != nil && *i.Email == email {
			return &i, nil
		}
	}
	return nil, nil
}

func (f *fakeStore) CreateIdentity(_ context.Context, i model.Identity) error {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.identities = append(f.identities, i)
	return nil
}

func (f *fakeStore) CreateConsents(_ context.Context, c biz.ConsentRecord) error {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.consents[c.UserID+"TERMS"+c.Versions.TermsVersion] = true
	f.consents[c.UserID+"PRIVACY"+c.Versions.PrivacyVersion] = true
	return nil
}

// The users module's AuthReads, over the same maps.

func (f *fakeStore) Create(_ context.Context, m usersport.AuthMember) error {
	f.mu.Lock()
	defer f.mu.Unlock()
	if f.createErr != nil {
		return f.createErr
	}
	f.members[m.ID] = &m
	return nil
}

func (f *fakeStore) SetName(_ context.Context, userID, name string) error {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.members[userID].Name = &name
	return nil
}

func (f *fakeStore) Find(_ context.Context, id string) (*usersport.AuthMember, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	if m := f.members[id]; m != nil {
		c := *m
		return &c, nil
	}
	return nil, nil
}

func (f *fakeStore) TouchLastActive(context.Context, string, time.Time, time.Duration) error {
	return nil
}

func (f *fakeStore) CreateSession(_ context.Context, s model.Session, maxSessions int) ([]string, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.maxSessions = maxSessions
	f.sessions[s.ID] = &s
	return nil, nil
}

func (f *fakeStore) FindSessionByRefreshHash(_ context.Context, hash string) (*model.Session, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	for _, s := range f.sessions {
		if s.RefreshTokenHash == hash || (s.PreviousRefreshTokenHash != nil && *s.PreviousRefreshTokenHash == hash) {
			c := *s
			return &c, nil
		}
	}
	return nil, nil
}

func (f *fakeStore) RotateSession(_ context.Context, id, oldHash, newHash string, expiresAt, now time.Time, _ port.ClientMeta) (bool, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	s := f.sessions[id]
	if s == nil || s.RefreshTokenHash != oldHash || s.RevokedAt != nil {
		return false, nil
	}
	s.PreviousRefreshTokenHash = &oldHash
	s.RefreshTokenHash = newHash
	s.ExpiresAt = expiresAt
	return true, nil
}

func (f *fakeStore) FindSession(_ context.Context, id string) (*model.Session, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	if s := f.sessions[id]; s != nil {
		c := *s
		return &c, nil
	}
	return nil, nil
}

func (f *fakeStore) RevokeSession(_ context.Context, id string, now time.Time) error {
	f.mu.Lock()
	defer f.mu.Unlock()
	if s := f.sessions[id]; s != nil && s.RevokedAt == nil {
		s.RevokedAt = &now
	}
	return nil
}

func (f *fakeStore) RevokeOwnSession(_ context.Context, userID, id string, now time.Time) (bool, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	if s := f.sessions[id]; s != nil && s.UserID == userID && s.RevokedAt == nil {
		s.RevokedAt = &now
		return true, nil
	}
	return false, nil
}

func (f *fakeStore) RevokeAllSessions(_ context.Context, userID string, now time.Time) ([]string, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	var out []string
	for id, s := range f.sessions {
		if s.UserID == userID && s.RevokedAt == nil {
			s.RevokedAt = &now
			out = append(out, id)
		}
	}
	return out, nil
}

func (f *fakeStore) ListActiveSessions(_ context.Context, userID string, now time.Time) ([]model.Session, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	var out []model.Session
	for _, s := range f.sessions {
		if s.UserID == userID && s.RevokedAt == nil && s.ExpiresAt.After(now) {
			out = append(out, *s)
		}
	}
	return out, nil
}

func (f *fakeStore) HasConsent(_ context.Context, userID, document, version string) (bool, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	return f.consents[userID+document+version], nil
}

func (f *fakeStore) RecordConsent(_ context.Context, r biz.ConsentRecord) error {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.consents[r.UserID+"TERMS"+r.Versions.TermsVersion] = true
	f.consents[r.UserID+"PRIVACY"+r.Versions.PrivacyVersion] = true
	return nil
}

func (f *fakeStore) FindLiveSession(_ context.Context, id string, now time.Time) (*model.Session, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	if s := f.sessions[id]; s != nil && s.RevokedAt == nil && s.ExpiresAt.After(now) {
		c := *s
		return &c, nil
	}
	return nil, nil
}

func (f *fakeStore) SetAppleGrant(context.Context, string, string, string) error { return nil }

type mailbox struct {
	mu    sync.Mutex
	codes []string
	tos   []string
}

func (m *mailbox) Send(_ context.Context, _ string, to string, data templates.Data, _ ...templates.Option) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	m.codes = append(m.codes, data["code"].(string))
	m.tos = append(m.tos, to)
	return nil
}

func (m *mailbox) last() string {
	m.mu.Lock()
	defer m.mu.Unlock()
	return m.codes[len(m.codes)-1]
}

type noBan struct{ banned bool }

func (b noBan) IsBanned(context.Context, port.BanListQuery) (bool, error) { return b.banned, nil }

type noAppeals struct{}

func (noAppeals) ForUser(context.Context, string) (port.AppealOffer, error) {
	return port.AppealOffer{}, nil
}
func (noAppeals) ForBanList(context.Context, port.BanListQuery) (port.AppealOffer, error) {
	return port.AppealOffer{}, nil
}

type legal struct{}

func (legal) ConsentVersions(context.Context) (string, string, error) { return "t1", "p1", nil }

type denyLimiter struct{ retry time.Duration }

func (d denyLimiter) Allow(context.Context, string, ratelimit.Rule) (ratelimit.Result, error) {
	return ratelimit.Result{Allowed: false, RetryAfter: d.retry}, nil
}

// fakeTokens is a tokenprovider whose tokens are "sub|sid|aud|exp".
type fakeTokens struct{}

func (fakeTokens) Issue(c tokenprovider.Claims, ttl time.Duration) (tokenprovider.Token, error) {
	return tokenprovider.Token{Value: c.Subject + "|" + c.SessionID + "|" + c.Audience, ExpiresAt: time.Now().Add(ttl)}, nil
}

func (fakeTokens) Parse(token, audience string) (tokenprovider.Claims, error) {
	var parts [3]string
	n := 0
	cur := ""
	for _, r := range token {
		if r == '|' && n < 2 {
			parts[n] = cur
			n++
			cur = ""
			continue
		}
		cur += string(r)
	}
	parts[n] = cur
	if n != 2 || parts[2] != audience {
		return tokenprovider.Claims{}, tokenprovider.ErrInvalid
	}
	return tokenprovider.Claims{Subject: parts[0], SessionID: parts[1], Audience: parts[2]}, nil
}

// ---- harness ----

type harness struct {
	svc   *service
	store *fakeStore
	mail  *mailbox
	clk   *clock.Fixed
	ban   *noBan
	cache cache.Cache
	deps  biz.Deps
}

func newHarness(t *testing.T, mut ...func(*biz.Deps)) *harness {
	t.Helper()
	c := memory.New(time.Minute)
	t.Cleanup(func() { _ = c.Close() })
	ps := eventsmem.New(nil)
	h := &harness{store: newStore(), mail: &mailbox{}, clk: clock.NewFixed(time.Date(2026, 1, 1, 12, 0, 0, 0, time.UTC)), ban: &noBan{}, cache: c}
	d := biz.Deps{
		Settings:  biz.Settings{OTPSecret: "test-secret", AccessTTL: 15 * time.Minute, RefreshTTL: 30 * 24 * time.Hour, MaxSessions: 5},
		Members:   h.store,
		Log:       slog.New(slog.NewTextHandler(io.Discard, nil)),
		Clock:     h.clk,
		Cache:     c,
		Limiter:   ratelimit.NewFixedWindow(c, "rl:"),
		Tokens:    fakeTokens{},
		Events:    ps,
		Analytics: observability.NoopAnalytics{},
		Mail:      h.mail,
		BanList:   h.ban,
		Appeals:   noAppeals{},
		Legal:     legal{},
	}
	for _, m := range mut {
		m(&d)
	}
	h.svc = newService(h.store, d)
	h.deps = d
	return h
}

var (
	device  = port.DeviceInput{DeviceID: "dev-1", Platform: enum.DevicePlatformIos}
	consent = &biz.ConsentVersions{TermsVersion: "t1", PrivacyVersion: "p1"}
)

func sc() biz.SignInContext {
	return biz.SignInContext{Consent: consent, Device: device, Meta: port.ClientMeta{IP: "1.2.3.4"}}
}

func code(t *testing.T, err error) string {
	t.Helper()
	var e *apperror.Error
	if !errors.As(err, &e) {
		t.Fatalf("not an apperror: %v", err)
	}
	return e.Code
}

func (h *harness) signIn(t *testing.T, email string) port.AuthPayload {
	t.Helper()
	ch, err := h.svc.RequestEmailOtp(t.Context(), email, enum.LocaleEn, "9.9.9.9")
	if err != nil {
		t.Fatal(err)
	}
	p, err := h.svc.VerifyEmailOtp(t.Context(), ch.ChallengeID, h.mail.last(), sc())
	if err != nil {
		t.Fatal(err)
	}
	return p
}

// ---- tests ----

func TestRequestEmailOtp(t *testing.T) {
	t.Run("sends a 6 digit code to the normalised address", func(t *testing.T) {
		h := newHarness(t)
		ch, err := h.svc.RequestEmailOtp(t.Context(), "  Ann@Example.COM ", enum.LocaleEn, "1.1.1.1")
		if err != nil || ch.ChallengeID == "" {
			t.Fatalf("%v %+v", err, ch)
		}
		if len(h.mail.last()) != 6 || h.mail.tos[0] != "ann@example.com" {
			t.Fatalf("mail %v %v", h.mail.codes, h.mail.tos)
		}
		if !ch.ResendAvailableAt.Equal(h.clk.Now().Add(model.OTPResendCooldown)) {
			t.Fatalf("resendAvailableAt %s", ch.ResendAvailableAt)
		}
	})
	t.Run("invalid email", func(t *testing.T) {
		h := newHarness(t)
		_, err := h.svc.RequestEmailOtp(t.Context(), "not-an-email", enum.LocaleEn, "1.1.1.1")
		if code(t, err) != apperror.CodeInvalidEmail {
			t.Fatal(err)
		}
	})
	t.Run("a second request within the cooldown is refused with retryAfterSeconds", func(t *testing.T) {
		h := newHarness(t)
		_, _ = h.svc.RequestEmailOtp(t.Context(), "a@b.co", enum.LocaleEn, "1.1.1.1")
		_, err := h.svc.RequestEmailOtp(t.Context(), "a@b.co", enum.LocaleEn, "1.1.1.1")
		var e *apperror.Error
		if !errors.As(err, &e) || e.Code != apperror.CodeOtpCooldown {
			t.Fatalf("got %v", err)
		}
		if n, _ := e.Extra["retryAfterSeconds"].(int64); n <= 0 || n > 60 {
			t.Fatalf("retryAfterSeconds %v", e.Extra["retryAfterSeconds"])
		}
		if len(h.mail.codes) != 1 {
			t.Fatal("no second mail during the cooldown")
		}
	})
	t.Run("rate limited", func(t *testing.T) {
		h := newHarness(t, func(d *biz.Deps) { d.Limiter = denyLimiter{retry: 90 * time.Second} })
		_, err := h.svc.RequestEmailOtp(t.Context(), "a@b.co", enum.LocaleEn, "1.1.1.1")
		var e *apperror.Error
		if !errors.As(err, &e) || e.Code != apperror.CodeRateLimited || e.Status != 429 || fmt.Sprint(e.Extra["retryAfterSeconds"]) != "90" {
			t.Fatalf("got %v %+v", err, e)
		}
		if len(h.mail.codes) != 0 {
			t.Fatal("no mail when limited")
		}
	})
	t.Run("a new code kills the earlier challenge (ACC-8)", func(t *testing.T) {
		h := newHarness(t)
		first, _ := h.svc.RequestEmailOtp(t.Context(), "a@b.co", enum.LocaleEn, "1.1.1.1")
		firstCode := h.mail.last()
		resetCooldown(t, h, "a@b.co")
		second, err := h.svc.RequestEmailOtp(t.Context(), "a@b.co", enum.LocaleEn, "1.1.1.1")
		if err != nil {
			t.Fatal(err)
		}
		if _, err := h.svc.VerifyOtp(t.Context(), first.ChallengeID, firstCode); code(t, err) != apperror.CodeOtpExpired {
			t.Fatalf("the replaced challenge must be dead: %v", err)
		}
		if _, err := h.svc.VerifyOtp(t.Context(), second.ChallengeID, h.mail.last()); err != nil {
			t.Fatalf("the new challenge works: %v", err)
		}
	})
}

func TestVerifyOtp(t *testing.T) {
	t.Run("right code returns the subject once", func(t *testing.T) {
		h := newHarness(t)
		ch, _ := h.svc.RequestEmailOtp(t.Context(), "a@b.co", enum.LocaleEn, "1.1.1.1")
		subj, err := h.svc.VerifyOtp(t.Context(), ch.ChallengeID, h.mail.last())
		if err != nil || subj != "a@b.co" {
			t.Fatalf("%q %v", subj, err)
		}
		if _, err := h.svc.VerifyOtp(t.Context(), ch.ChallengeID, h.mail.last()); code(t, err) != apperror.CodeOtpExpired {
			t.Fatalf("a code is single use: %v", err)
		}
	})
	t.Run("a challenge of the other kind is unknown (ACC-152)", func(t *testing.T) {
		h := newHarness(t)
		ch, _ := h.svc.RequestEmailOtp(t.Context(), "a@b.co", enum.LocaleEn, "1.1.1.1")
		if _, err := h.svc.verifyOtp.Phone(t.Context(), ch.ChallengeID, h.mail.last()); code(t, err) != apperror.CodeOtpExpired {
			t.Fatalf("an email code verified as a phone: %v", err)
		}
		if _, err := h.svc.VerifyOtp(t.Context(), ch.ChallengeID, h.mail.last()); err != nil {
			t.Fatalf("the email challenge still verifies by email: %v", err)
		}
	})
	t.Run("unknown challenge is expired", func(t *testing.T) {
		h := newHarness(t)
		if _, err := h.svc.VerifyOtp(t.Context(), "nope", "123456"); code(t, err) != apperror.CodeOtpExpired {
			t.Fatal(err)
		}
	})
	t.Run("wrong code counts attempts and locks at 5", func(t *testing.T) {
		h := newHarness(t)
		ch, _ := h.svc.RequestEmailOtp(t.Context(), "a@b.co", enum.LocaleEn, "1.1.1.1")
		real := h.mail.last()
		wrong := "000000"
		if real == wrong {
			wrong = "111111"
		}
		for left := 4; left >= 1; left-- {
			_, err := h.svc.VerifyOtp(t.Context(), ch.ChallengeID, wrong)
			var e *apperror.Error
			if !errors.As(err, &e) || e.Code != apperror.CodeOtpInvalid || fmt.Sprint(e.Extra["attemptsLeft"]) != fmt.Sprint(left) {
				t.Fatalf("attempt: %v want attemptsLeft %d", err, left)
			}
		}
		if _, err := h.svc.VerifyOtp(t.Context(), ch.ChallengeID, wrong); code(t, err) != apperror.CodeOtpLocked {
			t.Fatalf("5th wrong code must lock: %v", err)
		}
		// even the right code no longer works
		if _, err := h.svc.VerifyOtp(t.Context(), ch.ChallengeID, real); err == nil {
			t.Fatal("a locked challenge must stay dead")
		}
	})
	t.Run("whitespace around the code is ignored", func(t *testing.T) {
		h := newHarness(t)
		ch, _ := h.svc.RequestEmailOtp(t.Context(), "a@b.co", enum.LocaleEn, "1.1.1.1")
		if _, err := h.svc.VerifyOtp(t.Context(), ch.ChallengeID, " "+h.mail.last()+" "); err != nil {
			t.Fatal(err)
		}
	})
	t.Run("concurrent verifies of the right code succeed once", func(t *testing.T) {
		h := newHarness(t)
		ch, _ := h.svc.RequestEmailOtp(t.Context(), "a@b.co", enum.LocaleEn, "1.1.1.1")
		c := h.mail.last()
		var wg sync.WaitGroup
		var mu sync.Mutex
		ok := 0
		for range 10 {
			wg.Add(1)
			go func() {
				defer wg.Done()
				if _, err := h.svc.VerifyOtp(t.Context(), ch.ChallengeID, c); err == nil {
					mu.Lock()
					ok++
					mu.Unlock()
				}
			}()
		}
		wg.Wait()
		if ok != 1 {
			t.Fatalf("%d verifies succeeded", ok)
		}
	})
	t.Run("missing OTP secret is an internal error, not a bypass", func(t *testing.T) {
		h := newHarness(t, func(d *biz.Deps) { d.Settings.OTPSecret = "" })
		if _, err := h.svc.RequestEmailOtp(t.Context(), "a@b.co", enum.LocaleEn, "1.1.1.1"); err == nil {
			t.Fatal("must fail without AUTH_OTP_SECRET")
		}
	})
}

func TestSignIn(t *testing.T) {
	t.Run("first sign-in creates the member and a session", func(t *testing.T) {
		h := newHarness(t)
		p := h.signIn(t, "new@b.co")
		if !p.IsNewUser || p.NeedsConsent || p.AccessToken == "" || p.RefreshToken == "" {
			t.Fatalf("%+v", p)
		}
		if p.User.Status != enum.MemberStatusOnboarding || p.User.Email == nil || *p.User.Email != "new@b.co" {
			t.Fatalf("user %+v", p.User)
		}
		if h.store.maxSessions != 5 {
			t.Fatalf("max sessions passed to the store: %d", h.store.maxSessions)
		}
	})
	t.Run("second sign-in is not new and reuses the member", func(t *testing.T) {
		h := newHarness(t)
		a := h.signIn(t, "x@b.co")
		h.clk.Advance(2 * time.Minute)
		h.mail.codes = nil
		// bypass the cache cooldown by using another cache key space: a different device flow
		b := signInAgain(t, h, "x@b.co")
		if b.IsNewUser || b.User.ID != a.User.ID {
			t.Fatalf("%+v vs %+v", a.User, b.User)
		}
	})
	t.Run("new member without consent is refused (ACC-25)", func(t *testing.T) {
		h := newHarness(t)
		ch, _ := h.svc.RequestEmailOtp(t.Context(), "n@b.co", enum.LocaleEn, "1.1.1.1")
		s := sc()
		s.Consent = nil
		if _, err := h.svc.VerifyEmailOtp(t.Context(), ch.ChallengeID, h.mail.last(), s); code(t, err) != apperror.CodeConsentRequired {
			t.Fatal(err)
		}
		if len(h.store.members) != 0 {
			t.Fatal("no member row without consent")
		}
	})
	t.Run("outdated consent versions are refused", func(t *testing.T) {
		h := newHarness(t)
		ch, _ := h.svc.RequestEmailOtp(t.Context(), "n@b.co", enum.LocaleEn, "1.1.1.1")
		s := sc()
		s.Consent = &biz.ConsentVersions{TermsVersion: "old", PrivacyVersion: "p1"}
		if _, err := h.svc.VerifyEmailOtp(t.Context(), ch.ChallengeID, h.mail.last(), s); code(t, err) != apperror.CodeConsentOutdated {
			t.Fatal(err)
		}
	})
	t.Run("banned identity is refused", func(t *testing.T) {
		h := newHarness(t)
		h.ban.banned = true
		ch, _ := h.svc.RequestEmailOtp(t.Context(), "b@b.co", enum.LocaleEn, "1.1.1.1")
		if _, err := h.svc.VerifyEmailOtp(t.Context(), ch.ChallengeID, h.mail.last(), sc()); code(t, err) != apperror.CodeAccountBanned {
			t.Fatal(err)
		}
	})
	t.Run("member status refusals", func(t *testing.T) {
		now := time.Date(2026, 1, 1, 12, 0, 0, 0, time.UTC)
		future, past := now.Add(time.Hour), now.Add(-time.Hour)
		cases := []struct {
			name   string
			mut    func(*usersport.AuthMember)
			want   string
			wantOK bool
		}{
			{"banned", func(m *usersport.AuthMember) { m.Status = "BANNED" }, apperror.CodeAccountBanned, false},
			{"suspended until later", func(m *usersport.AuthMember) { m.Status = "SUSPENDED"; m.SuspendedUntil = &future }, apperror.CodeAccountSuspended, false},
			{"suspended indefinitely", func(m *usersport.AuthMember) { m.Status = "SUSPENDED" }, apperror.CodeAccountSuspended, false},
			{"suspension elapsed", func(m *usersport.AuthMember) { m.Status = "SUSPENDED"; m.SuspendedUntil = &past }, "", true},
			{"deleted", func(m *usersport.AuthMember) { m.Status = "DELETED"; m.DeletedAt = &past }, apperror.CodeAccountPendingDeletion, false},
		}
		for _, tc := range cases {
			t.Run(tc.name, func(t *testing.T) {
				h := newHarness(t)
				first := h.signIn(t, "s@b.co")
				tc.mut(h.store.members[first.User.ID])
				_, err := signInErr(t, h, "s@b.co")
				if tc.wantOK {
					if err != nil {
						t.Fatal(err)
					}
					return
				}
				if err == nil || code(t, err) != tc.want {
					t.Fatalf("got %v want %s", err, tc.want)
				}
			})
		}
	})
	t.Run("pending deletion carries purgeAt and a restore token", func(t *testing.T) {
		h := newHarness(t)
		first := h.signIn(t, "d@b.co")
		del := h.clk.Now().Add(-24 * time.Hour)
		m := h.store.members[first.User.ID]
		m.Status, m.DeletedAt = "DELETED", &del
		_, err := signInErr(t, h, "d@b.co")
		var e *apperror.Error
		if !errors.As(err, &e) || e.Code != apperror.CodeAccountPendingDeletion {
			t.Fatal(err)
		}
		purge, _ := e.Extra["purgeAt"].(time.Time)
		if want := del.Add(30 * 24 * time.Hour); !purge.Equal(want) {
			t.Fatalf("purgeAt %s want %s", purge, want)
		}
		tok, _ := e.Extra["restoreToken"].(string)
		if tok == "" {
			t.Fatal("restore token missing")
		}
		uid, ok, err := h.svc.RedeemRestoreToken(t.Context(), tok)
		if err != nil || !ok || uid != first.User.ID {
			t.Fatalf("redeem: %q %v %v", uid, ok, err)
		}
		if _, ok, _ := h.svc.RedeemRestoreToken(t.Context(), tok); ok {
			t.Fatal("restore token is single use")
		}
	})
	t.Run("a raced first sign-in retries once, then reports identity in use", func(t *testing.T) {
		h := newHarness(t)
		h.store.createErr = biz.ErrConflict
		ch, _ := h.svc.RequestEmailOtp(t.Context(), "r@b.co", enum.LocaleEn, "1.1.1.1")
		_, err := h.svc.VerifyEmailOtp(t.Context(), ch.ChallengeID, h.mail.last(), sc())
		if code(t, err) != apperror.CodeIdentityInUse {
			t.Fatal(err)
		}
	})
}

// resetCooldown drops the resend cooldown of an address, as 60 seconds of real time would.
func resetCooldown(t *testing.T, h *harness, subject string) {
	t.Helper()
	sum := sha256.Sum256([]byte(subject))
	hx := hex.EncodeToString(sum[:])
	if err := h.cache.Delete(t.Context(), "otp:cd:"+hx, "otp:cdat:"+hx); err != nil {
		t.Fatal(err)
	}
}

// signInErr runs a whole email sign-in for an address, skipping the resend cooldown.
func signInErr(t *testing.T, h *harness, email string) (port.AuthPayload, error) {
	t.Helper()
	resetCooldown(t, h, email)
	ch, err := h.svc.RequestEmailOtp(t.Context(), email, enum.LocaleEn, "9.9.9.9")
	if err != nil {
		return port.AuthPayload{}, err
	}
	return h.svc.VerifyEmailOtp(t.Context(), ch.ChallengeID, h.mail.last(), sc())
}

func signInAgain(t *testing.T, h *harness, email string) port.AuthPayload {
	t.Helper()
	p, err := signInErr(t, h, email)
	if err != nil {
		t.Fatal(err)
	}
	return p
}

// service gathers the use cases a test drives under the method names of the operations.
type service struct {
	requestEmailOtp *biz.RequestEmailOtp
	verifyEmailOtp  *biz.VerifyEmailOtp
	verifyOtp       *biz.VerifyOtp
	refresh         *biz.RefreshSession
	signOut         *biz.SignOut
	signOutAll      *biz.SignOutEverywhere
	revokeSession   *biz.RevokeSession
	mySessions      *biz.MySessions
	validate        *biz.ValidateMemberToken
	redeem          *biz.RedeemRestoreToken
	hasConsent      *biz.HasCurrentConsent
	acceptConsent   *biz.AcceptConsent
}

func newService(store biz.Store, d biz.Deps) *service {
	return &service{
		requestEmailOtp: biz.NewRequestEmailOtp(d), verifyEmailOtp: biz.NewVerifyEmailOtp(store, d), verifyOtp: biz.NewVerifyOtp(d),
		refresh: biz.NewRefreshSession(store, d), signOut: biz.NewSignOut(store, d), signOutAll: biz.NewSignOutEverywhere(store, d),
		revokeSession: biz.NewRevokeSession(store, d), mySessions: biz.NewMySessions(store, d),
		validate: biz.NewValidateMemberToken(store, d), redeem: biz.NewRedeemRestoreToken(d),
		hasConsent: biz.NewHasCurrentConsent(store, d), acceptConsent: biz.NewAcceptConsent(store, d),
	}
}

func (s *service) RequestEmailOtp(ctx context.Context, email string, locale enum.Locale, ip string) (port.OtpChallenge, error) {
	return s.requestEmailOtp.Run(ctx, email, locale, ip)
}

func (s *service) VerifyEmailOtp(ctx context.Context, challengeID, code string, sc biz.SignInContext) (port.AuthPayload, error) {
	return s.verifyEmailOtp.Run(ctx, challengeID, code, sc)
}

// VerifyOtp checks an email challenge (the kind every test here requests).
func (s *service) VerifyOtp(ctx context.Context, challengeID, code string) (string, error) {
	return s.verifyOtp.Email(ctx, challengeID, code)
}

func (s *service) RefreshSession(ctx context.Context, refreshToken, deviceID string, meta port.ClientMeta) (port.AuthPayload, error) {
	return s.refresh.Run(ctx, refreshToken, deviceID, meta)
}

func (s *service) SignOut(ctx context.Context, sessionID string) error {
	return s.signOut.Run(ctx, sessionID)
}

func (s *service) SignOutEverywhere(ctx context.Context, userID string) error {
	return s.signOutAll.Run(ctx, userID)
}

func (s *service) RevokeSession(ctx context.Context, userID, sessionID string) (bool, error) {
	return s.revokeSession.Run(ctx, userID, sessionID)
}

func (s *service) MySessions(ctx context.Context, userID, currentSessionID string) ([]biz.MemberSession, error) {
	return s.mySessions.Run(ctx, userID, currentSessionID)
}

func (s *service) ValidateMemberToken(ctx context.Context, token string) (reqctx.Member, error) {
	return s.validate.ValidateMemberToken(ctx, token)
}

func (s *service) RedeemRestoreToken(ctx context.Context, token string) (string, bool, error) {
	return s.redeem.Run(ctx, token)
}

func (s *service) HasCurrentConsent(ctx context.Context, userID string) (bool, error) {
	return s.hasConsent.HasCurrentConsent(ctx, userID)
}

func (s *service) AcceptConsent(ctx context.Context, userID string, c biz.ConsentVersions, meta port.ClientMeta) error {
	return s.acceptConsent.Run(ctx, userID, c, meta)
}

// fbVerifier answers every Facebook token with one identity.
type fbVerifier struct{ v port.VerifiedIdentity }

func (fbVerifier) Google(context.Context, string, []string) (port.VerifiedIdentity, error) {
	return port.VerifiedIdentity{}, errors.New("not google")
}

func (fbVerifier) Apple(context.Context, string, string, []string) (port.VerifiedIdentity, error) {
	return port.VerifiedIdentity{}, errors.New("not apple")
}

func (f fbVerifier) FacebookLimited(context.Context, string, string, string) (port.VerifiedIdentity, error) {
	return f.v, nil
}

func (f fbVerifier) FacebookAccessToken(context.Context, string, string, string) (port.VerifiedIdentity, error) {
	return f.v, nil
}

// ACC-174: a Facebook email never links: an unknown Facebook id whose email belongs to a member is
// IDENTITY_IN_USE and creates nothing; an unused email creates a member.
func TestFacebookEmailOfAnExistingMemberIsIdentityInUse(t *testing.T) {
	email := "fb@b.co"
	var verifier fbVerifier
	h := newHarness(t, func(d *biz.Deps) {
		d.Settings.FacebookAppID, d.Settings.FacebookSecret = "app", "secret"
		d.Verifier = &verifier
	})
	owner := h.signIn(t, email)
	signInFB := func(subject, mail string) (port.AuthPayload, error) {
		verifier.v = port.VerifiedIdentity{Subject: subject, Email: &mail, EmailVerified: true}
		uc := biz.NewSignInWithFacebook(h.store, h.deps)
		return uc.Run(t.Context(), "token", enum.FacebookTokenKindAccessToken, "", sc())
	}
	before := len(h.store.members)
	if _, err := signInFB("fb-1", email); code(t, err) != apperror.CodeIdentityInUse {
		t.Fatalf("a Facebook email of a member linked or signed in: %v", err)
	}
	if len(h.store.members) != before {
		t.Fatal("a member was created")
	}
	p, err := signInFB("fb-2", "fresh@b.co")
	if err != nil || !p.IsNewUser || p.User.ID == owner.User.ID {
		t.Fatalf("an unused Facebook email creates a member: %+v %v", p, err)
	}
}
