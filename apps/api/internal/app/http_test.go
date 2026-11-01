package app

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"fmt"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"
	"time"

	"github.com/pquerna/otp"
	"github.com/pquerna/otp/totp"

	"api/common/ids"
	"api/component/hasher/argon2id"
	"api/internal/config"
	"api/internal/testutil"
	adminmodel "api/module/admin/model"
)

// harness is the whole API in this process (real Postgres, MinIO and Mailpit of the test stack)
// behind an httptest server.
type harness struct {
	rt  *Runtime
	c   *testutil.Client
	cfg *config.Config
}

func start(t *testing.T, tune ...func(*config.Config)) *harness {
	t.Helper()
	return startWith(t, nil, tune...)
}

// startWith is start plus a hook that may replace parts of the runtime (the store drivers) before
// the modules are built.
func startWith(t *testing.T, setup func(*Runtime), tune ...func(*config.Config)) *harness {
	t.Helper()
	testutil.RequireStack(t)
	cfg, err := config.Load()
	if err != nil {
		t.Fatal(err)
	}
	// The client sends a per-harness X-Forwarded-For; one trusted hop makes it the client IP, so the
	// per-IP limits of one test never reach another (a redis cache keeps them across harnesses).
	cfg.TrustProxyHops = 1
	for _, f := range tune {
		f(cfg)
	}
	out := io.Writer(io.Discard)
	if os.Getenv("HF_TEST_LOG") == "1" {
		out = os.Stderr
	}
	log := slog.New(slog.NewTextHandler(out, nil))
	rt, err := Build(t.Context(), cfg, log)
	if err != nil {
		t.Fatal(err)
	}
	if setup != nil {
		setup(rt)
	}
	mods := modules(rt.Deps)
	for _, m := range mods {
		m.Jobs(rt.Queue)
	}
	if err := rt.Queue.Start(t.Context()); err != nil {
		t.Fatal(err)
	}
	engine, _ := NewHTTP(rt.Deps, mods)
	srv := httptest.NewServer(engine)
	t.Cleanup(func() {
		srv.Close()
		ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()
		_ = rt.Close(ctx)
	})
	c := testutil.NewClient(srv.URL)
	var b [3]byte
	_, _ = rand.Read(b[:])
	c.IP = fmt.Sprintf("10.%d.%d.%d", b[0], b[1], 1+b[2]%250)
	return &harness{rt: rt, c: c, cfg: cfg}
}

func unique(prefix string) string {
	return fmt.Sprintf("%s-%s", prefix, strings.ToLower(ids.New()[24:]))
}

func sha(s string) string { h := sha256.Sum256([]byte(s)); return hex.EncodeToString(h[:]) }

// resetCooldown drops the 60 s resend cooldown of an address so one test can sign in twice.
func (h *harness) resetCooldown(t *testing.T, email string) {
	t.Helper()
	if err := h.rt.Deps.Cache.Delete(t.Context(), "otp:cd:"+sha(email), "otp:cdat:"+sha(email)); err != nil {
		t.Fatal(err)
	}
}

type session struct {
	Access, Refresh, UserID, Email string
	IsNew, NeedsConsent            bool
	DeviceID                       string
}

// legalVersions reads the current published versions.
func (h *harness) legalVersions(t *testing.T) map[string]any {
	t.Helper()
	r := h.c.Get(t, "/v1/legal-documents", "")
	if r.Status != 200 {
		t.Fatalf("legal documents: %d %s", r.Status, r.Body)
	}
	return r.Map(t)
}

func (h *harness) consent(t *testing.T) map[string]string {
	t.Helper()
	m := h.legalVersions(t)
	out := map[string]string{}
	for _, v := range m["versions"].([]any) {
		doc := v.(map[string]any)
		switch strings.ToUpper(fmt.Sprint(doc["type"])) {
		case "TERMS":
			out["termsVersion"] = fmt.Sprint(doc["version"])
		case "PRIVACY":
			out["privacyVersion"] = fmt.Sprint(doc["version"])
		}
	}
	if out["termsVersion"] == "" || out["privacyVersion"] == "" {
		t.Fatalf("no current terms / privacy version: %v", m)
	}
	return out
}

// signIn signs a (new or known) member in by email OTP, reading the code from Mailpit.
func (h *harness) signIn(t *testing.T, email, deviceID string) session {
	t.Helper()
	h.resetCooldown(t, email)
	r := h.c.Post(t, "/v1/auth/email-otp", "", map[string]any{"email": email, "locale": "en"})
	if r.Status != 200 {
		t.Fatalf("request otp: %d %s", r.Status, r.Body)
	}
	challenge := r.Map(t)["challenge"].(map[string]any)["challengeId"].(string)
	code := testutil.MailpitCode(t, email)
	if deviceID == "" {
		deviceID = ids.New()
	}
	r = h.c.Post(t, "/v1/auth/email-otp/verify", "", map[string]any{
		"challengeId": challenge, "code": code, "consent": h.consent(t),
		"device": map[string]any{"deviceId": deviceID, "platform": "IOS", "deviceName": "test phone"},
	})
	if r.Status != 200 {
		t.Fatalf("verify otp: %d %s", r.Status, r.Body)
	}
	s := r.Map(t)["session"].(map[string]any)
	return session{
		Access: s["accessToken"].(string), Refresh: s["refreshToken"].(string),
		UserID: s["user"].(map[string]any)["id"].(string), Email: email,
		IsNew: s["isNewUser"].(bool), NeedsConsent: s["needsConsent"].(bool), DeviceID: deviceID,
	}
}

func TestBootEndpoints(t *testing.T) {
	h := start(t)
	for _, p := range []string{"/healthz", "/openapi.yaml", "/openapi.json"} {
		r := h.c.Get(t, p, "")
		if r.Status != 200 || len(r.Body) < 10 {
			t.Fatalf("%s: %d", p, r.Status)
		}
	}
	if m := h.c.Get(t, "/healthz", "").Map(t); m["status"] != "ok" {
		t.Fatalf("%v", m)
	}
	// Errors are problem+json with a code.
	r := h.c.Get(t, "/v1/me", "")
	p := r.Problem(t)
	if r.Status != 401 || p.Code != "UNAUTHENTICATED" {
		t.Fatalf("%d %+v", r.Status, p)
	}
	if r := h.c.Get(t, "/v1/no-such-route", ""); r.Status != 404 || r.Problem(t).Code != "NOT_FOUND" {
		t.Fatalf("%d %s", r.Status, r.Body)
	}
	if r := h.c.Get(t, "/v1/me", "garbage"); r.Status != 401 {
		t.Fatalf("bad token: %d", r.Status)
	}
}

func TestMemberEmailOtpSignIn(t *testing.T) {
	h := start(t)
	email := unique("otp") + "@example.test"

	// invalid email
	if r := h.c.Post(t, "/v1/auth/email-otp", "", map[string]any{"email": "nope"}); r.Status != 400 && r.Status != 422 {
		t.Fatalf("invalid email: %d %s", r.Status, r.Body)
	}

	r := h.c.Post(t, "/v1/auth/email-otp", "", map[string]any{"email": email, "locale": "vi"})
	if r.Status != 200 {
		t.Fatalf("%d %s", r.Status, r.Body)
	}
	ch := r.Map(t)["challenge"].(map[string]any)
	challenge := ch["challengeId"].(string)
	if ch["resendAvailableAt"] == nil {
		t.Fatalf("resendAvailableAt missing: %v", ch)
	}

	// a second request inside the cooldown
	r = h.c.Post(t, "/v1/auth/email-otp", "", map[string]any{"email": email})
	p := r.Problem(t)
	if r.Status != 429 || p.Code != "OTP_COOLDOWN" || p.Extra["retryAfterSeconds"] == nil {
		t.Fatalf("cooldown: %d %+v", r.Status, p)
	}

	code := testutil.MailpitCode(t, email)
	device := map[string]any{"deviceId": ids.New(), "platform": "IOS"}

	// wrong code
	wrong := "000000"
	if code == wrong {
		wrong = "111111"
	}
	r = h.c.Post(t, "/v1/auth/email-otp/verify", "", map[string]any{"challengeId": challenge, "code": wrong, "consent": h.consent(t), "device": device})
	p = r.Problem(t)
	if r.Status != 400 || p.Code != "OTP_INVALID" || fmt.Sprint(p.Extra["attemptsLeft"]) != "4" {
		t.Fatalf("wrong code: %d %+v", r.Status, p)
	}

	// right code and consent
	r = h.c.Post(t, "/v1/auth/email-otp/verify", "", map[string]any{"challengeId": challenge, "code": code, "consent": h.consent(t), "device": device})
	if r.Status != 200 {
		t.Fatalf("verify: %d %s", r.Status, r.Body)
	}
	s := r.Map(t)["session"].(map[string]any)
	access, refresh := s["accessToken"].(string), s["refreshToken"].(string)
	if s["isNewUser"] != true || s["needsConsent"] != false || access == "" || refresh == "" {
		t.Fatalf("%v", s)
	}
	user := s["user"].(map[string]any)
	if user["email"] != email || user["status"] != "ONBOARDING" {
		t.Fatalf("%v", user)
	}

	// the code is single use
	r = h.c.Post(t, "/v1/auth/email-otp/verify", "", map[string]any{"challengeId": challenge, "code": code, "consent": h.consent(t), "device": device})
	if p := r.Problem(t); p.Code != "OTP_EXPIRED" {
		t.Fatalf("reuse: %d %+v", r.Status, p)
	}

	// /v1/me
	r = h.c.Get(t, "/v1/me", access)
	if r.Status != 200 {
		t.Fatalf("me: %d %s", r.Status, r.Body)
	}
	me := r.Map(t)["me"].(map[string]any)
	if me["id"] != user["id"] || me["email"] != email {
		t.Fatalf("me %v", me)
	}

	// sessions
	r = h.c.Get(t, "/v1/auth/sessions", access)
	list := r.Map(t)["sessions"].([]any)
	if r.Status != 200 || len(list) != 1 || list[0].(map[string]any)["isCurrent"] != true {
		t.Fatalf("sessions: %d %s", r.Status, r.Body)
	}

	// refresh rotates; the old token is a reuse that kills the session
	r = h.c.Post(t, "/v1/auth/sessions/refresh", "", map[string]any{"refreshToken": refresh, "deviceId": device["deviceId"]})
	if r.Status != 200 {
		t.Fatalf("refresh: %d %s", r.Status, r.Body)
	}
	next := r.Map(t)["session"].(map[string]any)
	if next["refreshToken"] == refresh {
		t.Fatal("refresh token not rotated")
	}
	r = h.c.Post(t, "/v1/auth/sessions/refresh", "", map[string]any{"refreshToken": refresh, "deviceId": device["deviceId"]})
	if p := r.Problem(t); r.Status != 401 || p.Code != "SESSION_REVOKED" {
		t.Fatalf("reuse of a rotated token: %d %+v", r.Status, p)
	}
	r = h.c.Post(t, "/v1/auth/sessions/refresh", "", map[string]any{"refreshToken": next["refreshToken"], "deviceId": device["deviceId"]})
	if r.Status != 401 {
		t.Fatalf("the descendant of a reused token must be dead: %d", r.Status)
	}
	if r := h.c.Get(t, "/v1/me", next["accessToken"].(string)); r.Status != 401 {
		t.Fatalf("access token of a revoked session: %d", r.Status)
	}
}

func TestNewMemberNeedsConsent(t *testing.T) {
	h := start(t)
	email := unique("consent") + "@example.test"
	r := h.c.Post(t, "/v1/auth/email-otp", "", map[string]any{"email": email})
	challenge := r.Map(t)["challenge"].(map[string]any)["challengeId"].(string)
	code := testutil.MailpitCode(t, email)
	device := map[string]any{"deviceId": ids.New(), "platform": "IOS"}
	// ACC-25: no member row without the current consent
	r = h.c.Post(t, "/v1/auth/email-otp/verify", "", map[string]any{"challengeId": challenge, "code": code, "device": device})
	if p := r.Problem(t); r.Status != 403 || p.Code != "CONSENT_REQUIRED" {
		t.Fatalf("no consent: %d %+v", r.Status, p)
	}
	var n int64
	h.rt.Deps.DB.Raw("SELECT count(*) FROM users WHERE email = ?", email).Scan(&n)
	if n != 0 {
		t.Fatalf("%d member rows were created without consent", n)
	}
	// outdated versions
	h.resetCooldown(t, email)
	r = h.c.Post(t, "/v1/auth/email-otp", "", map[string]any{"email": email})
	challenge = r.Map(t)["challenge"].(map[string]any)["challengeId"].(string)
	r = h.c.Post(t, "/v1/auth/email-otp/verify", "", map[string]any{
		"challengeId": challenge, "code": testutil.MailpitCodeNth(t, email, 2), "device": device,
		"consent": map[string]string{"termsVersion": "0", "privacyVersion": "0"},
	})
	if p := r.Problem(t); r.Status != 403 || p.Code != "CONSENT_OUTDATED" {
		t.Fatalf("outdated consent: %d %+v", r.Status, p)
	}
}

func TestMemberSignOutAndMaxSessions(t *testing.T) {
	h := start(t, func(c *config.Config) { c.Auth.MaxSessions = 2 })
	email := unique("sess") + "@example.test"
	a := h.signIn(t, email, "")
	if !a.IsNew {
		t.Fatal("first sign-in is new")
	}
	b := h.signIn(t, email, "")
	if b.IsNew || b.UserID != a.UserID {
		t.Fatalf("second sign-in: %+v", b)
	}
	if r := h.c.Get(t, "/v1/me", a.Access); r.Status != 200 {
		t.Fatalf("both sessions live: %d", r.Status)
	}
	c3 := h.signIn(t, email, "")
	// AUTH_MAX_SESSIONS=2: the oldest session (a) is revoked, at once.
	if r := h.c.Get(t, "/v1/me", a.Access); r.Status != 401 {
		t.Fatalf("the oldest session must be revoked beyond the max: %d %s", r.Status, r.Body)
	}
	if r := h.c.Get(t, "/v1/me", b.Access); r.Status != 200 {
		t.Fatalf("b: %d", r.Status)
	}
	if r := h.c.Get(t, "/v1/me", c3.Access); r.Status != 200 {
		t.Fatalf("c: %d", r.Status)
	}
	// the same device replaces its own session
	c4 := h.signIn(t, email, c3.DeviceID)
	if r := h.c.Get(t, "/v1/me", c3.Access); r.Status != 401 {
		t.Fatalf("a device keeps one session: %d", r.Status)
	}
	if r := h.c.Get(t, "/v1/me", b.Access); r.Status != 200 {
		t.Fatalf("b must survive a same-device replacement: %d", r.Status)
	}

	// sign out
	if r := h.c.Post(t, "/v1/auth/sign-out", c4.Access, nil); r.Status != 200 {
		t.Fatalf("sign-out: %d %s", r.Status, r.Body)
	}
	if r := h.c.Get(t, "/v1/me", c4.Access); r.Status != 401 {
		t.Fatalf("after sign-out: %d", r.Status)
	}
	// sign out everywhere
	if r := h.c.Post(t, "/v1/auth/sign-out-everywhere", b.Access, nil); r.Status != 200 {
		t.Fatalf("sign-out-everywhere: %d %s", r.Status, r.Body)
	}
	if r := h.c.Get(t, "/v1/me", b.Access); r.Status != 401 {
		t.Fatalf("after sign-out everywhere: %d", r.Status)
	}
}

func TestAccountDeleteAndRestore(t *testing.T) {
	h := start(t)
	email := unique("del") + "@example.test"
	s := h.signIn(t, email, "")

	r := h.c.Post(t, "/v1/me/deletion", s.Access, map[string]any{"reason": "testing"})
	if r.Status != 200 {
		t.Fatalf("delete: %d %s", r.Status, r.Body)
	}
	d := r.Map(t)["deletion"].(map[string]any)
	if d["purgeAt"] == nil || d["deletedAt"] == nil {
		t.Fatalf("%v", d)
	}
	if r := h.c.Get(t, "/v1/me", s.Access); r.Status != 401 {
		t.Fatalf("a deleted member's token must stop working at once: %d", r.Status)
	}

	// signing in again answers ACCOUNT_PENDING_DELETION with a restore token
	h.resetCooldown(t, email)
	r = h.c.Post(t, "/v1/auth/email-otp", "", map[string]any{"email": email})
	challenge := r.Map(t)["challenge"].(map[string]any)["challengeId"].(string)
	code := testutil.MailpitCode(t, email)
	device := map[string]any{"deviceId": ids.New(), "platform": "ANDROID"}
	r = h.c.Post(t, "/v1/auth/email-otp/verify", "", map[string]any{"challengeId": challenge, "code": code, "consent": h.consent(t), "device": device})
	p := r.Problem(t)
	if r.Status != 403 || p.Code != "ACCOUNT_PENDING_DELETION" {
		t.Fatalf("%d %+v", r.Status, p)
	}
	token, _ := p.Extra["restoreToken"].(string)
	if token == "" || p.Extra["purgeAt"] == nil {
		t.Fatalf("extras: %+v", p.Extra)
	}

	r = h.c.Post(t, "/v1/account-restores", "", map[string]any{"restoreToken": token, "device": device})
	if r.Status != 200 {
		t.Fatalf("restore: %d %s", r.Status, r.Body)
	}
	access := r.Map(t)["session"].(map[string]any)["accessToken"].(string)
	if r := h.c.Get(t, "/v1/me", access); r.Status != 200 {
		t.Fatalf("restored: %d", r.Status)
	}
	// the token is single use
	r = h.c.Post(t, "/v1/account-restores", "", map[string]any{"restoreToken": token, "device": device})
	if p := r.Problem(t); p.Code != "RESTORE_UNAVAILABLE" {
		t.Fatalf("reuse: %d %+v", r.Status, p)
	}
}

func TestSupportRequest(t *testing.T) {
	h := start(t)
	// anonymous, validation
	r := h.c.Post(t, "/v1/support-requests", "", map[string]any{"category": "BUG", "email": "support-test@example.test"})
	if r.Status != 400 && r.Status != 422 {
		t.Fatalf("a request without a message: %d %s", r.Status, r.Body)
	}
	_ = r.Problem(t)
	msg := "The swipe screen froze " + unique("m")
	r = h.c.Post(t, "/v1/support-requests", "", map[string]any{
		"category": "BUG", "email": "support-test@example.test", "message": msg, "platform": "IOS", "appVersion": "1.0.0", "locale": "en",
	})
	if r.Status != 201 {
		t.Fatalf("submit: %d %s", r.Status, r.Body)
	}
	req := r.Map(t)["request"].(map[string]any)
	id := req["id"].(string)

	// staff sees it
	admin := h.adminSession(t, "admin")
	r = h.c.Get(t, "/v1/admin/support-requests", admin.Access)
	if r.Status != 200 || !strings.Contains(string(r.Body), id) {
		t.Fatalf("admin list: %d %s", r.Status, r.Body)
	}
	if r := h.c.Get(t, "/v1/admin/support-requests/"+id, admin.Access); r.Status != 200 || !strings.Contains(string(r.Body), msg) {
		t.Fatalf("admin get: %d %s", r.Status, r.Body)
	}
	if r := h.c.Get(t, "/v1/admin/support-requests", ""); r.Status != 401 {
		t.Fatalf("anonymous: %d", r.Status)
	}
}

// tinyPNG is a valid 1x1 image.
var tinyPNG = []byte{
	0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52, 0x00, 0x00, 0x00, 0x01,
	0x00, 0x00, 0x00, 0x01, 0x08, 0x06, 0x00, 0x00, 0x00, 0x1f, 0x15, 0xc4, 0x89, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x44, 0x41,
	0x54, 0x78, 0x9c, 0x63, 0xf8, 0xff, 0xff, 0x3f, 0x00, 0x05, 0xfe, 0x02, 0xfe, 0xa7, 0x35, 0x81, 0x84, 0x00, 0x00, 0x00,
	0x00, 0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82,
}

func TestPresignedUploadToMinio(t *testing.T) {
	h := start(t)
	s := h.signIn(t, unique("up")+"@example.test", "")

	if r := h.c.Post(t, "/v1/files/uploads", "", map[string]any{}); r.Status != 401 {
		t.Fatalf("anonymous: %d", r.Status)
	}
	// a content type the feature does not allow
	r := h.c.Post(t, "/v1/files/uploads", s.Access, map[string]any{
		"featureType": "SUPPORT_SCREENSHOT", "filename": "x.exe", "contentType": "application/x-msdownload", "fileSize": 100,
	})
	if r.Status < 400 || r.Status >= 500 {
		t.Fatalf("an executable must be refused: %d %s", r.Status, r.Body)
	}
	_ = r.Problem(t)

	r = h.c.Post(t, "/v1/files/uploads", s.Access, map[string]any{
		"featureType": "SUPPORT_SCREENSHOT", "filename": "shot.png", "contentType": "image/png", "fileSize": len(tinyPNG),
	})
	if r.Status != 201 {
		t.Fatalf("presign: %d %s", r.Status, r.Body)
	}
	up := r.Map(t)["upload"].(map[string]any)
	file := up["file"].(map[string]any)
	id := file["id"].(string)

	put, _ := http.NewRequestWithContext(t.Context(), up["method"].(string), up["uploadUrl"].(string), strings.NewReader(string(tinyPNG)))
	if hs, ok := up["headers"].(map[string]any); ok {
		for k, v := range hs {
			put.Header.Set(k, fmt.Sprint(v))
		}
	}
	put.Header.Set("Content-Type", "image/png")
	res, err := http.DefaultClient.Do(put)
	if err != nil {
		t.Fatal(err)
	}
	body, _ := io.ReadAll(res.Body)
	_ = res.Body.Close()
	if res.StatusCode/100 != 2 {
		t.Fatalf("PUT to MinIO: %d %s", res.StatusCode, body)
	}

	r = h.c.Post(t, "/v1/files/"+id+"/confirm", s.Access, nil)
	if r.Status != 200 {
		t.Fatalf("confirm: %d %s", r.Status, r.Body)
	}
	// somebody else cannot confirm it
	other := h.signIn(t, unique("up2")+"@example.test", "")
	if r := h.c.Post(t, "/v1/files/"+id+"/confirm", other.Access, nil); r.Status != 404 && r.Status != 403 {
		t.Fatalf("another member confirmed the file: %d %s", r.Status, r.Body)
	}
}

func TestNotificationPreferencesAndPushTokens(t *testing.T) {
	h := start(t)
	s := h.signIn(t, unique("ntf")+"@example.test", "")
	r := h.c.Get(t, "/v1/notification-preferences", s.Access)
	if r.Status != 200 {
		t.Fatalf("%d %s", r.Status, r.Body)
	}
	pref := r.Map(t)["preferences"].(map[string]any)
	if pref["newMessage"] != true {
		t.Fatalf("defaults are on: %v", pref)
	}
	r = h.c.Patch(t, "/v1/notification-preferences", s.Access, map[string]any{"newMessage": false})
	if r.Status != 200 || r.Map(t)["preferences"].(map[string]any)["newMessage"] != false {
		t.Fatalf("%d %s", r.Status, r.Body)
	}
	if r := h.c.Get(t, "/v1/notification-preferences", s.Access); r.Map(t)["preferences"].(map[string]any)["newMessage"] != false {
		t.Fatal("the change must persist")
	}
	r = h.c.Post(t, "/v1/push-tokens", s.Access, map[string]any{"deviceId": s.DeviceID, "platform": "IOS", "token": "ExponentPushToken[" + unique("tok") + "]"})
	if r.Status != 200 {
		t.Fatalf("register push token: %d %s", r.Status, r.Body)
	}
	if r := h.c.Get(t, "/v1/notification-preferences", ""); r.Status != 401 {
		t.Fatalf("anonymous: %d", r.Status)
	}
}

func TestUsersLocaleAndOnboardingPatch(t *testing.T) {
	h := start(t)
	s := h.signIn(t, unique("usr")+"@example.test", "")
	r := h.c.Put(t, "/v1/me/locale", s.Access, map[string]any{"locale": "vi"})
	if r.Status != 200 {
		t.Fatalf("locale: %d %s", r.Status, r.Body)
	}
	// without a name onboarding cannot complete
	if r := h.c.Post(t, "/v1/me/onboarding/complete", s.Access, nil); r.Status < 400 {
		t.Fatalf("incomplete onboarding completed: %d %s", r.Status, r.Body)
	}
	r = h.c.Patch(t, "/v1/me", s.Access, map[string]any{"firstName": "Linh"})
	if r.Status != 200 {
		t.Fatalf("onboarding patch: %d %s", r.Status, r.Body)
	}
	me := h.c.Get(t, "/v1/me", s.Access).Map(t)["me"].(map[string]any)
	if me["locale"] != "vi" || me["firstName"] != "Linh" {
		t.Fatalf("%v", me)
	}
	// ACC-181: an invalid name is refused
	if r := h.c.Patch(t, "/v1/me", s.Access, map[string]any{"firstName": "   "}); r.Status != 400 && r.Status != 422 {
		t.Fatalf("invalid name: %d", r.Status)
	}
	// completing onboarding once the name and consent exist makes the member ACTIVE
	if r := h.c.Post(t, "/v1/me/onboarding/complete", s.Access, nil); r.Status != 200 {
		t.Fatalf("complete onboarding: %d %s", r.Status, r.Body)
	}
	if st := h.status(t, s.UserID); st != "ACTIVE" {
		t.Fatalf("status %s", st)
	}
}

// ---- admin ----

type adminSess struct {
	Access, Refresh, Email, Secret string
	Recovery                       []string
	// Code is the TOTP code the enrolment spent; its step cannot sign in again (ACC-82).
	Code string
}

// makeAdmin inserts an active account with a known password and no authenticator.
func (h *harness) makeAdmin(t *testing.T, role string, mustChange bool) (email, password string) {
	t.Helper()
	email, password = unique(role)+"@go-ts-test.local", "pw-"+unique("x")+"-long"
	hash, err := argon2id.New(argon2id.Params{Memory: 1024, Time: 1, Threads: 1, SaltLen: 16, KeyLen: 32}).Hash(password)
	if err != nil {
		t.Fatal(err)
	}
	acc := adminmodel.Account{ID: ids.New(), Email: email, PasswordHash: hash, Role: role, Status: "ACTIVE", MustChangePassword: mustChange, CreatedAt: time.Now(), UpdatedAt: time.Now()}
	if err := h.rt.Deps.DB.Create(&acc).Error; err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		_ = h.rt.Deps.DB.Exec("DELETE FROM admin_sessions WHERE admin_id = ?", acc.ID).Error
		_ = h.rt.Deps.DB.Exec("DELETE FROM admin_recovery_codes WHERE admin_id = ?", acc.ID).Error
	})
	return email, password
}

func totpCode(t *testing.T, secret string) string {
	t.Helper()
	return totpCodeAt(t, secret, time.Now())
}

// totpNextCode is the code of the next 30 s step: inside the ±1 step tolerance and later than a step
// spent just now, so a second sign-in needs no wait (TOTP steps are single-use, ACC-82).
func totpNextCode(t *testing.T, secret string) string {
	t.Helper()
	return totpCodeAt(t, secret, time.Now().Add(30*time.Second))
}

func totpCodeAt(t *testing.T, secret string, at time.Time) string {
	t.Helper()
	c, err := totp.GenerateCodeCustom(secret, at, totp.ValidateOpts{Period: 30, Digits: otp.DigitsSix, Algorithm: otp.AlgorithmSHA1})
	if err != nil {
		t.Fatal(err)
	}
	return c
}

// enrolAdmin runs sign-in → totp/setup → totp/confirm.
func (h *harness) enrolAdmin(t *testing.T, email, password string) adminSess {
	t.Helper()
	r := h.c.Post(t, "/v1/admin/auth/sign-in", "", map[string]any{"email": email, "password": password})
	if r.Status != 200 {
		t.Fatalf("admin sign-in: %d %s", r.Status, r.Body)
	}
	in := r.Map(t)
	if in["totpSetupRequired"] != true {
		t.Fatalf("first sign-in needs enrolment: %v", in)
	}
	ch := in["challengeId"].(string)
	r = h.c.Post(t, "/v1/admin/auth/totp/setup", "", map[string]any{"challengeId": ch})
	if r.Status != 200 {
		t.Fatalf("totp setup: %d %s", r.Status, r.Body)
	}
	secret := r.Map(t)["secret"].(string)
	code := totpCode(t, secret)
	r = h.c.Post(t, "/v1/admin/auth/totp/confirm", "", map[string]any{"challengeId": ch, "code": code})
	if r.Status != 200 {
		t.Fatalf("totp confirm: %d %s", r.Status, r.Body)
	}
	m := r.Map(t)
	s := adminSess{Access: m["accessToken"].(string), Refresh: m["refreshToken"].(string), Email: email, Secret: secret, Code: code}
	for _, c := range m["recoveryCodes"].([]any) {
		s.Recovery = append(s.Recovery, c.(string))
	}
	return s
}

// adminSession returns a fully signed-in admin of role.
func (h *harness) adminSession(t *testing.T, role string) adminSess {
	t.Helper()
	email, pw := h.makeAdmin(t, role, false)
	return h.enrolAdmin(t, email, pw)
}

func TestAdminSignInFlow(t *testing.T) {
	h := start(t)
	email, pw := h.makeAdmin(t, "admin", false)

	// wrong password and unknown account answer alike
	for _, c := range [][2]string{{email, "wrong-password-xx"}, {"ghost@go-ts-test.local", pw}} {
		r := h.c.Post(t, "/v1/admin/auth/sign-in", "", map[string]any{"email": c[0], "password": c[1]})
		if p := r.Problem(t); r.Status != 401 || p.Code != "INVALID_CREDENTIALS" {
			t.Fatalf("%v: %d %+v", c, r.Status, p)
		}
	}

	s := h.enrolAdmin(t, email, pw)
	if len(s.Recovery) != 10 {
		t.Fatalf("%d recovery codes", len(s.Recovery))
	}
	r := h.c.Get(t, "/v1/admin/me", s.Access)
	if r.Status != 200 {
		t.Fatalf("me: %d %s", r.Status, r.Body)
	}
	me := r.Map(t)["admin"].(map[string]any)
	if me["email"] != email || me["role"] != "admin" || me["totpEnabled"] != true {
		t.Fatalf("%v", me)
	}
	// a member token is not an admin token, and the reverse
	member := h.signIn(t, unique("mem")+"@example.test", "")
	if r := h.c.Get(t, "/v1/admin/me", member.Access); r.Status != 401 {
		t.Fatalf("member token on an admin route: %d", r.Status)
	}
	if r := h.c.Get(t, "/v1/me", s.Access); r.Status != 401 {
		t.Fatalf("admin token on a member route: %d", r.Status)
	}

	// second sign-in: password then TOTP
	r = h.c.Post(t, "/v1/admin/auth/sign-in", "", map[string]any{"email": email, "password": pw})
	in := r.Map(t)
	if in["totpSetupRequired"] != false || in["totpRequired"] != true {
		t.Fatalf("%v", in)
	}
	ch := in["challengeId"].(string)
	if r := h.c.Post(t, "/v1/admin/auth/totp/verify", "", map[string]any{"challengeId": ch, "code": "000000"}); r.Status != 401 || r.Problem(t).Code != "INVALID_TOTP" {
		t.Fatalf("wrong totp: %d %s", r.Status, r.Body)
	}
	// ACC-82: the code the enrolment spent is refused (its step is claimed, or out of the window).
	if r := h.c.Post(t, "/v1/admin/auth/totp/verify", "", map[string]any{"challengeId": ch, "code": s.Code}); r.Status != 401 || r.Problem(t).Code != "INVALID_TOTP" {
		t.Fatalf("replayed enrolment code: %d %s", r.Status, r.Body)
	}
	next := totpNextCode(t, s.Secret)
	r = h.c.Post(t, "/v1/admin/auth/totp/verify", "", map[string]any{"challengeId": ch, "code": next})
	if r.Status != 200 {
		t.Fatalf("verify: %d %s", r.Status, r.Body)
	}
	second := r.Map(t)
	// the same code twice: the step is spent
	r = h.c.Post(t, "/v1/admin/auth/sign-in", "", map[string]any{"email": email, "password": pw})
	ch = r.Map(t)["challengeId"].(string)
	if r := h.c.Post(t, "/v1/admin/auth/totp/verify", "", map[string]any{"challengeId": ch, "code": next}); r.Status != 401 || r.Problem(t).Code != "INVALID_TOTP" {
		t.Fatalf("replayed totp: %d %s", r.Status, r.Body)
	}

	// refresh, then sign out
	r = h.c.Post(t, "/v1/admin/auth/refresh", "", map[string]any{"refreshToken": second["refreshToken"]})
	if r.Status != 200 {
		t.Fatalf("refresh: %d %s", r.Status, r.Body)
	}
	access := r.Map(t)["accessToken"].(string)
	if r := h.c.Post(t, "/v1/admin/auth/sign-out", access, nil); r.Status != 200 {
		t.Fatalf("sign-out: %d %s", r.Status, r.Body)
	}
	if r := h.c.Get(t, "/v1/admin/me", access); r.Status != 401 {
		t.Fatalf("after sign-out: %d", r.Status)
	}

	// the audit log recorded the sign-ins
	r = h.c.Get(t, "/v1/admin/audit-log?action=admin.sign_in", s.Access)
	if r.Status != 200 {
		t.Fatalf("audit log: %d %s", r.Status, r.Body)
	}
}

func TestAdminLockoutAfterFiveFailures(t *testing.T) {
	h := start(t)
	email, pw := h.makeAdmin(t, "admin", false)
	for i := 1; i <= 4; i++ {
		r := h.c.Post(t, "/v1/admin/auth/sign-in", "", map[string]any{"email": email, "password": "wrong-password-xx"})
		if r.Problem(t).Code != "INVALID_CREDENTIALS" {
			t.Fatalf("failure %d: %s", i, r.Body)
		}
	}
	r := h.c.Post(t, "/v1/admin/auth/sign-in", "", map[string]any{"email": email, "password": "wrong-password-xx"})
	if p := r.Problem(t); r.Status != 403 || p.Code != "ADMIN_LOCKED" {
		t.Fatalf("5th failure: %d %+v", r.Status, p)
	}
	r = h.c.Post(t, "/v1/admin/auth/sign-in", "", map[string]any{"email": email, "password": pw})
	if p := r.Problem(t); p.Code != "ADMIN_LOCKED" {
		t.Fatalf("the right password is refused while locked: %d %+v", r.Status, p)
	}
}

func TestAdminTemporaryPasswordAndPermissions(t *testing.T) {
	h := start(t)
	root := h.adminSession(t, "admin")

	// admin creates a moderator: temporary password, must change it
	modEmail := unique("mod") + "@go-ts-test.local"
	r := h.c.Post(t, "/v1/admin/accounts", root.Access, map[string]any{"email": modEmail, "role": "moderator"})
	if r.Status != 201 {
		t.Fatalf("create account: %d %s", r.Status, r.Body)
	}
	temp := r.Map(t)["temporaryPassword"].(string)
	t.Cleanup(func() {
		h.rt.Deps.DB.Exec("DELETE FROM admin_sessions WHERE admin_id IN (SELECT id FROM admin_accounts WHERE email = ?)", modEmail)
	})
	mod := h.enrolAdmin(t, modEmail, temp)

	// ADM-20: a temporary password only allows change-password / me / sign-out
	r = h.c.Get(t, "/v1/admin/accounts", mod.Access)
	if p := r.Problem(t); p.Code != "PASSWORD_CHANGE_REQUIRED" {
		t.Fatalf("temporary password: %d %+v", r.Status, p)
	}
	if r := h.c.Get(t, "/v1/admin/me", mod.Access); r.Status != 200 {
		t.Fatalf("me is allowed: %d", r.Status)
	}
	if r := h.c.Post(t, "/v1/admin/auth/change-password", mod.Access, map[string]any{"currentPassword": temp, "newPassword": "short"}); r.Status < 400 {
		t.Fatalf("weak password accepted: %d", r.Status)
	}
	r = h.c.Post(t, "/v1/admin/auth/change-password", mod.Access, map[string]any{"currentPassword": temp, "newPassword": "a brand new password"})
	if r.Status != 200 {
		t.Fatalf("change password: %d %s", r.Status, r.Body)
	}

	// ADM-6: the moderator lacks admin:write
	r = h.c.Get(t, "/v1/admin/accounts", mod.Access)
	if p := r.Problem(t); r.Status != 403 || p.Code != "PERMISSION_REQUIRED" {
		t.Fatalf("moderator on admin accounts: %d %+v", r.Status, p)
	}
	if r := h.c.Post(t, "/v1/admin/accounts", mod.Access, map[string]any{"email": unique("x") + "@go-ts-test.local", "role": "moderator"}); r.Status != 403 {
		t.Fatalf("moderator created an account: %d", r.Status)
	}
	// but may read what a moderator may read
	if r := h.c.Get(t, "/v1/admin/support-requests", mod.Access); r.Status != 200 {
		t.Fatalf("moderator support read: %d %s", r.Status, r.Body)
	}
}

// ADM-6 / ADM-15: a denied attempt is written to the audit log as permission_denied.
func TestPermissionDeniedIsAudited(t *testing.T) {
	h := start(t)
	root := h.adminSession(t, "admin")
	mod := h.adminSession(t, "moderator")
	if r := h.c.Get(t, "/v1/admin/accounts", mod.Access); r.Status != 403 {
		t.Fatalf("setup: %d", r.Status)
	}
	r := h.c.Get(t, "/v1/admin/audit-log?action=permission_denied", root.Access)
	if r.Status != 200 {
		t.Fatalf("audit log: %d %s", r.Status, r.Body)
	}
	if !strings.Contains(string(r.Body), "permission_denied") {
		t.Fatalf("no permission_denied audit row after a denied attempt: %s", r.Body)
	}
}

func TestAppConfigMaintenanceGate(t *testing.T) {
	h := start(t)
	root := h.adminSession(t, "admin")
	t.Cleanup(func() {
		h.rt.Deps.DB.Exec("UPDATE app_config SET maintenance_enabled = false, min_version_ios = NULL, min_version_android = NULL")
	})

	r := h.c.Get(t, "/v1/app/status", "")
	if r.Status != 200 || r.Map(t)["maintenance"].(map[string]any)["enabled"] != false {
		t.Fatalf("default status: %d %s", r.Status, r.Body)
	}
	r = h.c.Patch(t, "/v1/admin/app-config", root.Access, map[string]any{"maintenanceEnabled": true, "maintenanceMessageEn": "Back soon"})
	if r.Status != 200 {
		t.Fatalf("update: %d %s", r.Status, r.Body)
	}
	st := h.c.Get(t, "/v1/app/status", "").Map(t)
	if st["maintenance"].(map[string]any)["enabled"] != true {
		t.Fatalf("%v", st)
	}
	// APP-25: the gate answers MAINTENANCE on member operations, not on the status or admin ones
	member := h.c.Post(t, "/v1/auth/email-otp", "", map[string]any{"email": unique("m") + "@example.test"})
	if p := member.Problem(t); member.Status != 503 || p.Code != "MAINTENANCE" {
		t.Fatalf("member operation under maintenance: %d %+v", member.Status, p)
	}
	if r := h.c.Get(t, "/v1/app/status", ""); r.Status != 200 {
		t.Fatalf("status must stay open: %d", r.Status)
	}
	if r := h.c.Get(t, "/v1/admin/me", root.Access); r.Status != 200 {
		t.Fatalf("admin must stay open: %d", r.Status)
	}
	r = h.c.Patch(t, "/v1/admin/app-config", root.Access, map[string]any{"maintenanceEnabled": false})
	if r.Status != 200 {
		t.Fatalf("%d %s", r.Status, r.Body)
	}
	if r := h.c.Get(t, "/v1/legal-documents", ""); r.Status != 200 {
		t.Fatalf("after maintenance: %d", r.Status)
	}
}

// ADM-42: when daily_metrics is empty the API queues one backfill of 90 days at start-up.
func TestMetricsBackfillIsQueuedOnEmptyTable(t *testing.T) {
	testutil.RequireStack(t)
	h := start(t)
	if err := h.rt.Deps.DB.Exec("DELETE FROM daily_metrics").Error; err != nil {
		t.Fatal(err)
	}
	h2 := start(t) // a fresh start-up on the empty table
	_ = h2
	deadline := time.Now().Add(20 * time.Second)
	var n int64
	for time.Now().Before(deadline) {
		h.rt.Deps.DB.Raw("SELECT count(*) FROM daily_metrics").Scan(&n)
		if n > 0 {
			return
		}
		time.Sleep(500 * time.Millisecond)
	}
	t.Fatalf("daily_metrics is still empty %s after a start-up on an empty table: the backfill was never queued", "20s")
}
