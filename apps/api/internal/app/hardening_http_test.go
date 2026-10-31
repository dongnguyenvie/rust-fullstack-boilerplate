package app

// Tests of the BP-5 hardening over HTTP on the test stack: member status refusal (ACC-36), the
// sanction and promo transactions (D2), admin lockout under parallel attempts (ACC-83), OTP kinds
// (ACC-152), realtime close codes (D6, ENG-37), /readyz and the request deadline (ENG-575).

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log/slog"
	"net"
	"net/http"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/coder/websocket"
	"github.com/gin-gonic/gin"

	"api/common/ids"
	"api/component/cache"
	"api/component/realtime"
	"api/internal/config"
	"api/internal/testutil"
)

// failOn installs a trigger that raises on table when cond holds (a forced failure inside a
// transaction) and drops it at the end of the test.
func failOn(t *testing.T, h *harness, table, timing, cond string) {
	t.Helper()
	name := "hf529_" + strings.ReplaceAll(ids.New(), "-", "")[:16]
	mustExec(t, h, `CREATE OR REPLACE FUNCTION hf529_fail() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'forced failure (test trigger)'; END $$`)
	mustExec(t, h, fmt.Sprintf(`CREATE TRIGGER %s %s ON %s FOR EACH ROW WHEN (%s) EXECUTE FUNCTION hf529_fail()`, name, timing, table, cond))
	t.Cleanup(func() {
		h.rt.Deps.DB.Exec(fmt.Sprintf(`DROP TRIGGER IF EXISTS %s ON %s`, name, table))
	})
}

func (h *harness) count(t *testing.T, sql string, args ...any) int64 {
	t.Helper()
	var n int64
	if err := h.rt.Deps.DB.WithContext(t.Context()).Raw(sql, args...).Scan(&n).Error; err != nil {
		t.Fatalf("%s: %v", sql, err)
	}
	return n
}

func (h *harness) status(t *testing.T, uid string) string {
	t.Helper()
	var s string
	if err := h.rt.Deps.DB.WithContext(t.Context()).Raw(`SELECT status FROM users WHERE id = ?`, uid).Scan(&s).Error; err != nil {
		t.Fatal(err)
	}
	return s
}

// ACC-36: a suspended or banned member's token is refused with UNAUTHENTICATED even while the
// session is live (the revocation of ACC-39 not seen yet).
func TestMemberTokenRefusedWhenBannedOrSuspended(t *testing.T) {
	h := start(t)
	for _, st := range []string{"SUSPENDED", "BANNED", "DELETED"} {
		t.Run(st, func(t *testing.T) {
			m := h.activeMember(t, "Sta", "MAN")
			if r := h.c.Get(t, "/v1/me", m.Access); r.Status != 200 {
				t.Fatalf("before: %d %s", r.Status, r.Body)
			}
			// the status changes while the session stays live; a status change drops the cached check
			mustExec(t, h, `UPDATE users SET status = ? WHERE id = ?`, st, m.UserID)
			if n := h.count(t, `SELECT count(*) FROM sessions WHERE user_id = ? AND revoked_at IS NULL`, m.UserID); n == 0 {
				t.Fatal("the session must still be live for this test")
			}
			if err := h.rt.Deps.Cache.Delete(t.Context(), "auth-session:"+sessionID(t, h, m)); err != nil {
				t.Fatal(err)
			}
			r := h.c.Get(t, "/v1/me", m.Access)
			if p := r.Problem(t); r.Status != 401 || p.Code != "UNAUTHENTICATED" {
				t.Fatalf("%s member's token: %d %+v", st, r.Status, p)
			}
			// and the cached refusal holds on the next request
			if r := h.c.Get(t, "/v1/me", m.Access); r.Status != 401 {
				t.Fatalf("second request: %d", r.Status)
			}
		})
	}
	t.Run("a suspension through moderation ends the token at once", func(t *testing.T) {
		adm := h.adminSession(t, "admin")
		m := h.activeMember(t, "Sus", "MAN")
		if r := h.c.Get(t, "/v1/me", m.Access); r.Status != 200 { // cache the ACTIVE check
			t.Fatalf("before: %d", r.Status)
		}
		r := h.c.Post(t, "/v1/admin/moderation/users/"+m.UserID+"/actions", adm.Access, map[string]any{"type": "SUSPEND", "days": 3, "reason": "spam", "note": "suspended by the test run"})
		if r.Status != 200 {
			t.Fatalf("suspend: %d %s", r.Status, r.Body)
		}
		if r := h.c.Get(t, "/v1/me", m.Access); r.Status != 401 || r.Problem(t).Code != "UNAUTHENTICATED" {
			t.Fatalf("suspended member's token: %d %s", r.Status, r.Body)
		}
	})
}

// sessionID is the live session of a member signed in once.
func sessionID(t *testing.T, h *harness, m member) string {
	t.Helper()
	var id string
	if err := h.rt.Deps.DB.WithContext(t.Context()).Raw(`SELECT id FROM sessions WHERE user_id = ? AND revoked_at IS NULL ORDER BY created_at DESC LIMIT 1`, m.UserID).Scan(&id).Error; err != nil || id == "" {
		t.Fatalf("no session: %v", err)
	}
	return id
}

// D2, BP-5.2: the action row, the ban list, the status and the moderation.actionTaken event of a
// sanction commit together; a failure at any step leaves nothing behind.
func TestSanctionIsOneTransaction(t *testing.T) {
	h := start(t)
	adm := h.adminSession(t, "admin")
	for _, c := range []struct {
		name, table, timing, cond string
	}{
		{"the status update fails", "users", "BEFORE UPDATE", "NEW.id::text = '%s' AND NEW.status = 'BANNED'"},
		{"the event insert fails", "outbox_events", "BEFORE INSERT", "NEW.topic = 'moderation.actionTaken' AND NEW.payload->>'userId' = '%s'"},
	} {
		t.Run(c.name, func(t *testing.T) {
			m := h.activeMember(t, "Txn", "MAN")
			failOn(t, h, c.table, c.timing, fmt.Sprintf(c.cond, m.UserID))
			r := h.c.Post(t, "/v1/admin/moderation/users/"+m.UserID+"/actions", adm.Access, map[string]any{"type": "BAN", "reason": "harassment", "note": "ban that must roll back"})
			if r.Status != 500 {
				t.Fatalf("a forced failure must fail the ban: %d %s", r.Status, r.Body)
			}
			if n := h.count(t, `SELECT count(*) FROM moderation_actions WHERE user_id = ?`, m.UserID); n != 0 {
				t.Errorf("%d action rows survived the rollback", n)
			}
			if n := h.count(t, `SELECT count(*) FROM ban_entries WHERE user_id = ?`, m.UserID); n != 0 {
				t.Errorf("%d ban entries survived the rollback", n)
			}
			if n := h.count(t, `SELECT count(*) FROM outbox_events WHERE topic = 'moderation.actionTaken' AND payload->>'userId' = ?`, m.UserID); n != 0 {
				t.Errorf("%d events survived the rollback", n)
			}
			if st := h.status(t, m.UserID); st != "ACTIVE" {
				t.Errorf("status %s after a rolled back ban", st)
			}
			if r := h.c.Get(t, "/v1/me", m.Access); r.Status != 200 {
				t.Errorf("sessions revoked by a rolled back ban: %d", r.Status)
			}
		})
	}
	t.Run("without a failure everything commits", func(t *testing.T) {
		m := h.activeMember(t, "Txo", "MAN")
		h.banMember(t, adm, m.UserID, "harassment")
		if n := h.count(t, `SELECT count(*) FROM moderation_actions WHERE user_id = ?`, m.UserID); n != 1 {
			t.Errorf("%d action rows", n)
		}
		if n := h.count(t, `SELECT count(*) FROM ban_entries WHERE user_id = ?`, m.UserID); n == 0 {
			t.Error("no ban entry")
		}
		if n := h.count(t, `SELECT count(*) FROM outbox_events WHERE topic = 'moderation.actionTaken' AND payload->>'userId' = ?`, m.UserID); n != 1 {
			t.Errorf("%d actionTaken events", n)
		}
		if st := h.status(t, m.UserID); st != "BANNED" {
			t.Errorf("status %s", st)
		}
	})
}

// SUB-28, D2: a promo code and its audit row commit together.
func TestPromoAuditInItsTransaction(t *testing.T) {
	h := start(t)
	adm := h.adminSession(t, "admin")
	code := strings.ToUpper("TX" + strings.ReplaceAll(ids.New(), "-", "")[20:32])
	failOn(t, h, "admin_audit_events", "BEFORE INSERT", fmt.Sprintf("NEW.action = 'promo_code.create' AND position('%s' in NEW.after_state::text) > 0", code))
	r := h.c.Post(t, "/v1/admin/promo-codes", adm.Access, map[string]any{"code": code, "plan": "GOLD", "durationDays": 7})
	if r.Status != 500 {
		t.Fatalf("a failed audit must fail the create: %d %s", r.Status, r.Body)
	}
	if n := h.count(t, `SELECT count(*) FROM promo_codes WHERE code = ?`, code); n != 0 {
		t.Fatalf("the promo code was kept without its audit row (%d)", n)
	}
	ok := strings.ToUpper("TY" + strings.ReplaceAll(ids.New(), "-", "")[20:32])
	if r := h.c.Post(t, "/v1/admin/promo-codes", adm.Access, map[string]any{"code": ok, "plan": "GOLD", "durationDays": 7}); r.Status != 200 {
		t.Fatalf("create: %d %s", r.Status, r.Body)
	}
	if n := h.count(t, `SELECT count(*) FROM admin_audit_events WHERE action = 'promo_code.create' AND position(? in after_state::text) > 0`, ok); n != 1 {
		t.Fatalf("%d audit rows for the created code", n)
	}
}

// ACC-83, ADM-15: parallel wrong passwords cannot slip past the lock (the count is one atomic
// UPDATE … RETURNING), and the account ends locked.
func TestAdminLockoutUnderParallelAttempts(t *testing.T) {
	h := start(t)
	email, pw := h.makeAdmin(t, "admin", false)
	const n = 9
	var wg sync.WaitGroup
	codes := make([]string, n)
	statuses := make([]int, n)
	for i := range n {
		wg.Go(func() {
			r := h.c.Post(t, "/v1/admin/auth/sign-in", "", map[string]any{"email": email, "password": "wrong-password-xx"})
			statuses[i], codes[i] = r.Status, r.Problem(t).Code
		})
	}
	wg.Wait()
	locked := 0
	for i, c := range codes {
		switch c {
		case "ADMIN_LOCKED":
			locked++
		case "INVALID_CREDENTIALS":
		default:
			t.Fatalf("attempt %d: %d %s", i, statuses[i], c)
		}
	}
	if locked == 0 {
		t.Fatalf("%d parallel failures never locked the account: %v", n, codes)
	}
	r := h.c.Post(t, "/v1/admin/auth/sign-in", "", map[string]any{"email": email, "password": pw})
	if p := r.Problem(t); r.Status != 403 || p.Code != "ADMIN_LOCKED" {
		t.Fatalf("the right password after the lock: %d %+v", r.Status, p)
	}
}

// ACC-152: an email challenge is unknown to verifyPhoneOtp (and keeps working by email).
func TestOtpChallengeKinds(t *testing.T) {
	h := start(t)
	email := unique("kind") + "@example.test"
	h.resetCooldown(t, email)
	r := h.c.Post(t, "/v1/auth/email-otp", "", map[string]any{"email": email, "locale": "en"})
	if r.Status != 200 {
		t.Fatalf("request: %d %s", r.Status, r.Body)
	}
	ch := r.Map(t)["challenge"].(map[string]any)["challengeId"].(string)
	code := testutil.MailpitCode(t, email)
	device := map[string]any{"deviceId": ids.New(), "platform": "IOS"}
	r = h.c.Post(t, "/v1/auth/phone-otp/verify", "", map[string]any{"challengeId": ch, "code": code, "consent": h.consent(t), "device": device})
	if p := r.Problem(t); r.Status >= 300 || p.Code != "" {
		if p.Code != "OTP_EXPIRED" {
			t.Fatalf("email challenge on verifyPhoneOtp: %d %+v", r.Status, p)
		}
	} else {
		t.Fatalf("an email code signed in by phone: %d %s", r.Status, r.Body)
	}
	r = h.c.Post(t, "/v1/auth/email-otp/verify", "", map[string]any{"challengeId": ch, "code": code, "consent": h.consent(t), "device": device})
	if r.Status != 200 {
		t.Fatalf("the email challenge by email: %d %s", r.Status, r.Body)
	}
}

// ---- realtime close codes (D6, ENG-37) ----

// rtSocket is a raw realtime connection that reports how it ended.
type rtSocket struct {
	ws     *websocket.Conn
	frames chan realtime.Envelope
	closed chan websocket.StatusCode // the close code, -1 for a non-close error
}

func dialRealtime(t *testing.T, base, ip, token string) *rtSocket {
	t.Helper()
	ctx, cancel := context.WithCancel(context.Background())
	t.Cleanup(cancel)
	ws, resp, err := websocket.Dial(ctx, strings.Replace(base, "http://", "ws://", 1)+"/v1/realtime", &websocket.DialOptions{
		Subprotocols: []string{realtime.Subprotocol, "bearer." + token},
		HTTPHeader:   http.Header{"X-Forwarded-For": []string{ip}},
	})
	if resp != nil && resp.Body != nil {
		_ = resp.Body.Close()
	}
	if err != nil {
		t.Fatalf("dial realtime: %v", err)
	}
	s := &rtSocket{ws: ws, frames: make(chan realtime.Envelope, 64), closed: make(chan websocket.StatusCode, 1)}
	go func() {
		defer func() { _ = ws.CloseNow() }()
		for {
			_, raw, err := ws.Read(ctx)
			if err != nil {
				s.closed <- websocket.CloseStatus(err)
				return
			}
			var e realtime.Envelope
			if json.Unmarshal(raw, &e) == nil {
				select {
				case s.frames <- e:
				default:
				}
			}
		}
	}()
	return s
}

// ready waits until the hub delivers to the socket (it is registered and subscribed).
func (s *rtSocket) ready(t *testing.T, hub *realtime.Hub, userID string) {
	t.Helper()
	deadline := time.Now().Add(5 * time.Second)
	for time.Now().Before(deadline) {
		_ = hub.SendToUser(t.Context(), userID, realtime.Envelope{Type: "probe", Data: []byte(`{}`)})
		select {
		case e := <-s.frames:
			if e.Type == "probe" {
				return
			}
		case code := <-s.closed:
			t.Fatalf("socket closed before it was ready: %d", code)
		case <-time.After(100 * time.Millisecond):
		}
	}
	t.Fatal("socket never received a frame")
}

func (s *rtSocket) wantClose(t *testing.T, code websocket.StatusCode, within time.Duration) {
	t.Helper()
	select {
	case got := <-s.closed:
		if got != code {
			t.Fatalf("closed with %d, want %d", got, code)
		}
	case <-time.After(within):
		t.Fatalf("socket still open after %s, want close %d", within, code)
	}
}

func (s *rtSocket) wantOpen(t *testing.T, d time.Duration) {
	t.Helper()
	select {
	case got := <-s.closed:
		t.Fatalf("socket closed with %d, want it open", got)
	case <-time.After(d):
	}
}

// ACC-37, ENG-37: signing out closes the session's sockets with 4001 at once; another device's
// socket stays.
func TestSignOutClosesSocketWith4001(t *testing.T) {
	h := start(t)
	m := h.activeMember(t, "Rto", "MAN")
	other := h.signIn(t, m.Email, "")
	a := dialRealtime(t, h.c.Base, h.c.IP, m.Access)
	b := dialRealtime(t, h.c.Base, h.c.IP, other.Access)
	a.ready(t, h.rt.Hub, m.UserID)
	b.ready(t, h.rt.Hub, m.UserID)
	if r := h.c.Post(t, "/v1/auth/sign-out", m.Access, nil); r.Status != 200 {
		t.Fatalf("sign-out: %d %s", r.Status, r.Body)
	}
	a.wantClose(t, realtime.CodeSessionEnded, 5*time.Second)
	b.wantOpen(t, 500*time.Millisecond)
	// a signed-out token cannot connect again
	c := dialRealtimeMayFail(t, h.c.Base, h.c.IP, m.Access)
	if c != nil {
		c.wantClose(t, realtime.CodeSessionEnded, 5*time.Second)
	}
}

// dialRealtimeMayFail dials and returns nil when the upgrade itself is refused.
func dialRealtimeMayFail(t *testing.T, base, ip, token string) *rtSocket {
	t.Helper()
	ctx, cancel := context.WithTimeout(t.Context(), 5*time.Second)
	defer cancel()
	ws, resp, err := websocket.Dial(ctx, strings.Replace(base, "http://", "ws://", 1)+"/v1/realtime", &websocket.DialOptions{
		Subprotocols: []string{realtime.Subprotocol, "bearer." + token},
		HTTPHeader:   http.Header{"X-Forwarded-For": []string{ip}},
	})
	if resp != nil && resp.Body != nil {
		_ = resp.Body.Close()
	}
	if err != nil {
		return nil
	}
	_ = ws.CloseNow()
	return dialRealtime(t, base, ip, token)
}

// ACC-39, ENG-37: a ban closes every socket of the member with 4001.
func TestBanClosesSocketsWith4001(t *testing.T) {
	h := start(t)
	adm := h.adminSession(t, "admin")
	m := h.activeMember(t, "Rtb", "MAN")
	other := h.signIn(t, m.Email, "")
	a := dialRealtime(t, h.c.Base, h.c.IP, m.Access)
	b := dialRealtime(t, h.c.Base, h.c.IP, other.Access)
	a.ready(t, h.rt.Hub, m.UserID)
	b.ready(t, h.rt.Hub, m.UserID)
	h.banMember(t, adm, m.UserID, "harassment")
	a.wantClose(t, realtime.CodeSessionEnded, 5*time.Second)
	b.wantClose(t, realtime.CodeSessionEnded, 5*time.Second)
}

// ENG-36: above REALTIME_MAX_SOCKETS_PER_MEMBER the next socket closes with 4029; a freed slot
// lets the member in again.
func TestPerMemberSocketCap4029(t *testing.T) {
	h := start(t, func(c *config.Config) { c.Realtime.MaxSocketsPerMember = 2 })
	m := h.activeMember(t, "Cap", "MAN")
	a := dialRealtime(t, h.c.Base, h.c.IP, m.Access)
	b := dialRealtime(t, h.c.Base, h.c.IP, m.Access)
	a.ready(t, h.rt.Hub, m.UserID)
	b.ready(t, h.rt.Hub, m.UserID)
	c := dialRealtime(t, h.c.Base, h.c.IP, m.Access)
	c.wantClose(t, realtime.CodeTooManySockets, 3*time.Second)
	a.wantOpen(t, 200*time.Millisecond)
	_ = a.ws.Close(websocket.StatusNormalClosure, "bye")
	<-a.closed
	deadline := time.Now().Add(3 * time.Second)
	for {
		d := dialRealtime(t, h.c.Base, h.c.IP, m.Access)
		select {
		case code := <-d.closed:
			if code != realtime.CodeTooManySockets || time.Now().After(deadline) {
				t.Fatalf("after a socket closed: %d", code)
			}
			continue // the hub has not removed the closed socket yet
		case <-time.After(500 * time.Millisecond):
		}
		break
	}
}

// ---- runtime (ENG-575) ----

// /readyz answers 200 while the database and cache answer, 503 TEMPORARILY_UNAVAILABLE when one
// does not and for good from the start of the shutdown.
func TestReadyzFlips(t *testing.T) {
	h := start(t)
	ready := newReadiness(h.rt.Deps)
	gin.SetMode(gin.ReleaseMode)
	r := gin.New()
	ready.register(r)
	srv := newTestServer(t, r)
	c := testutil.NewClient(srv)
	if res := c.Get(t, "/readyz", ""); res.Status != 200 {
		t.Fatalf("ready: %d %s", res.Status, res.Body)
	}
	ready.stop()
	if res := c.Get(t, "/readyz", ""); res.Status != 503 || res.Problem(t).Code != "TEMPORARILY_UNAVAILABLE" {
		t.Fatalf("stopping: %d %s", res.Status, res.Body)
	}

	down := newReadiness(h.rt.Deps)
	down.cache = brokenCache{h.rt.Deps.Cache}
	r2 := gin.New()
	down.register(r2)
	c2 := testutil.NewClient(newTestServer(t, r2))
	if res := c2.Get(t, "/readyz", ""); res.Status != 503 {
		t.Fatalf("cache down: %d %s", res.Status, res.Body)
	}
}

// The whole shutdown of Run (ENG-575, D6): /readyz turns 503 while /healthz keeps answering
// during the drain, then sockets close with 1001.
func TestShutdownDrainsThenCloses1001(t *testing.T) {
	testutil.RequireStack(t)
	cfg, err := config.Load()
	if err != nil {
		t.Fatal(err)
	}
	cfg.Port = freePort(t)
	cfg.ShutdownDrainMS = 1500
	cfg.ShutdownTimeoutMS = 8000
	cfg.TrustProxyHops = 1
	log := slog.New(slog.NewTextHandler(io.Discard, nil))
	ctx, stop := context.WithCancel(context.Background())
	defer stop()
	done := make(chan error, 1)
	go func() { done <- Run(ctx, cfg, log, Options{HTTP: true, Worker: true}) }()
	base := fmt.Sprintf("http://127.0.0.1:%d", cfg.Port)
	c := testutil.NewClient(base)
	waitFor(t, 20*time.Second, func() bool {
		req, _ := http.NewRequestWithContext(t.Context(), http.MethodGet, base+"/readyz", nil)
		res, err := http.DefaultClient.Do(req)
		if err != nil {
			return false
		}
		_ = res.Body.Close()
		return res.StatusCode == 200
	})
	// a member of this process, signed in through it
	h := &harness{c: c, cfg: cfg}
	c.IP = "10.250.250.1"
	email := unique("sd") + "@example.test"
	s := signInVia(t, c, email)
	sock := dialRealtime(t, base, c.IP, s)

	stop()
	time.Sleep(300 * time.Millisecond)
	if res := c.Get(t, "/readyz", ""); res.Status != 503 {
		t.Fatalf("readyz during the drain: %d", res.Status)
	}
	if res := c.Get(t, "/healthz", ""); res.Status != 200 {
		t.Fatalf("healthz during the drain: %d", res.Status)
	}
	sock.wantOpen(t, 500*time.Millisecond) // still draining
	sock.wantClose(t, websocket.StatusGoingAway, 5*time.Second)
	select {
	case err := <-done:
		if err != nil {
			t.Fatalf("Run: %v", err)
		}
	case <-time.After(10 * time.Second):
		t.Fatal("Run did not return within the shutdown budget")
	}
	_ = h
}

// signInVia signs a new member in by email OTP through c and returns the access token.
func signInVia(t *testing.T, c *testutil.Client, email string) string {
	t.Helper()
	r := c.Post(t, "/v1/auth/email-otp", "", map[string]any{"email": email, "locale": "en"})
	if r.Status != 200 {
		t.Fatalf("otp: %d %s", r.Status, r.Body)
	}
	ch := r.Map(t)["challenge"].(map[string]any)["challengeId"].(string)
	legal := c.Get(t, "/v1/legal-documents", "").Map(t)
	consent := map[string]string{}
	for _, v := range legal["versions"].([]any) {
		d := v.(map[string]any)
		switch strings.ToUpper(fmt.Sprint(d["type"])) {
		case "TERMS":
			consent["termsVersion"] = fmt.Sprint(d["version"])
		case "PRIVACY":
			consent["privacyVersion"] = fmt.Sprint(d["version"])
		}
	}
	r = c.Post(t, "/v1/auth/email-otp/verify", "", map[string]any{"challengeId": ch, "code": testutil.MailpitCode(t, email), "consent": consent,
		"device": map[string]any{"deviceId": ids.New(), "platform": "IOS"}})
	if r.Status != 200 {
		t.Fatalf("verify: %d %s", r.Status, r.Body)
	}
	return r.Map(t)["session"].(map[string]any)["accessToken"].(string)
}

// An operation past REQUEST_TIMEOUT_MS answers 503 TEMPORARILY_UNAVAILABLE without waiting for
// the database (ENG-575).
func TestRequestDeadline(t *testing.T) {
	h := start(t, func(c *config.Config) {
		c.RequestTimeoutMS = 800
		c.DB.StatementTimeoutMS = 10000 // above the deadline, so the deadline is what ends the call
	})
	m := h.activeMember(t, "Ddl", "MAN")
	tx := h.rt.Deps.DB.Begin()
	if tx.Error != nil {
		t.Fatal(tx.Error)
	}
	defer tx.Rollback()
	if err := tx.Exec(`SELECT 1 FROM users WHERE id = ? FOR UPDATE`, m.UserID).Error; err != nil {
		t.Fatal(err)
	}
	began := time.Now()
	r := h.c.Patch(t, "/v1/me", m.Access, map[string]any{"firstName": "Blocked"})
	took := time.Since(began)
	if p := r.Problem(t); r.Status != 503 || p.Code != "TEMPORARILY_UNAVAILABLE" {
		t.Fatalf("blocked update past the deadline: %d %s (after %s)", r.Status, r.Body, took)
	}
	if took > 4*time.Second {
		t.Fatalf("the deadline did not bound the request: %s", took)
	}
	tx.Rollback()
	if r := h.c.Patch(t, "/v1/me", m.Access, map[string]any{"firstName": "Free"}); r.Status != 200 {
		t.Fatalf("after the lock: %d %s", r.Status, r.Body)
	}
}

// ---- helpers ----

func newTestServer(t *testing.T, h http.Handler) string {
	t.Helper()
	l, err := (&net.ListenConfig{}).Listen(t.Context(), "tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	srv := &http.Server{Handler: h, ReadHeaderTimeout: 5 * time.Second}
	go func() { _ = srv.Serve(l) }()
	t.Cleanup(func() { _ = srv.Close() })
	return "http://" + l.Addr().String()
}

func freePort(t *testing.T) int {
	t.Helper()
	l, err := (&net.ListenConfig{}).Listen(t.Context(), "tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	defer l.Close()
	return l.Addr().(*net.TCPAddr).Port
}

func waitFor(t *testing.T, within time.Duration, ok func() bool) {
	t.Helper()
	deadline := time.Now().Add(within)
	for time.Now().Before(deadline) {
		if ok() {
			return
		}
		time.Sleep(100 * time.Millisecond)
	}
	t.Fatalf("condition not met within %s", within)
}

// brokenCache fails every read, as a cache that is down.
type brokenCache struct{ cache.Cache }

func (brokenCache) Get(context.Context, string) ([]byte, bool, error) {
	return nil, false, errors.New("cache down")
}
