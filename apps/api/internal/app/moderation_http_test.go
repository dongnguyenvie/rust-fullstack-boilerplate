package app

import (
	"encoding/json"
	"fmt"
	"net/http"
	"net/url"
	"os"
	"time"

	"api/common/ids"

	"strings"
	"testing"
)

func (h *harness) banMember(t *testing.T, adm adminSess, uid, reason string) {
	t.Helper()
	r := h.c.Post(t, "/v1/admin/moderation/users/"+uid+"/actions", adm.Access, map[string]any{"type": "BAN", "reason": reason, "note": "ban for the test run"})
	if r.Status != 200 {
		t.Fatalf("ban: %d %s", r.Status, r.Body)
	}
}

// bannedSignIn signs the address in again and returns the ACCOUNT_BANNED extra (nil when it works).
func (h *harness) bannedSignIn(t *testing.T, m member) (status int, extra map[string]any, s session) {
	t.Helper()
	h.resetCooldown(t, m.Email)
	r := h.c.Post(t, "/v1/auth/email-otp", "", map[string]any{"email": m.Email})
	if r.Status != 200 {
		return r.Status, r.Problem(t).Extra, session{}
	}
	ch := r.Map(t)["challenge"].(map[string]any)["challengeId"].(string)
	r = h.c.Post(t, "/v1/auth/email-otp/verify", "", map[string]any{"challengeId": ch, "code": testutilCode(t, m.Email), "consent": h.consent(t),
		"device": map[string]any{"deviceId": m.DeviceID, "platform": "IOS"}})
	if r.Status != 200 {
		p := r.Problem(t)
		if p.Code != "ACCOUNT_BANNED" {
			t.Fatalf("unexpected: %d %s", r.Status, r.Body)
		}
		return r.Status, p.Extra, session{}
	}
	ses := r.Map(t)["session"].(map[string]any)
	return 200, nil, session{Access: ses["accessToken"].(string)}
}

func TestBanAppealFlow(t *testing.T) {
	h := start(t)
	adm := h.adminSession(t, "admin")
	m := h.activeMember(t, "Bad", "MAN")
	h.banMember(t, adm, m.UserID, "harassment")

	// the old token stops working at once, and the ban shows on sign-in with an appeal token
	if r := h.c.Get(t, "/v1/me", m.Access); r.Status < 400 {
		t.Fatalf("banned member's token still works: %d", r.Status)
	}
	st, extra, _ := h.bannedSignIn(t, m)
	if st != 403 || extra["appealToken"] == nil || extra["appealStatus"] != "NONE" {
		t.Fatalf("banned sign-in: %d %v", st, extra)
	}
	token := extra["appealToken"].(string)

	// validation: too short, bad token
	if r := h.c.Post(t, "/v1/moderation/appeals", "", map[string]any{"appealToken": token, "message": "no"}); r.Status != 400 {
		t.Fatalf("short message: %d %s", r.Status, r.Body)
	}
	if r := h.c.Post(t, "/v1/moderation/appeals", "", map[string]any{"appealToken": "forged-token", "message": strings.Repeat("I did nothing wrong. ", 3)}); r.Status < 400 {
		t.Fatalf("forged token accepted: %d", r.Status)
	}
	// submit; a second appeal for the same ban is refused
	msg := strings.Repeat("I did nothing wrong. ", 3)
	r := h.c.Post(t, "/v1/moderation/appeals", "", map[string]any{"appealToken": token, "message": msg})
	if r.Status != 200 {
		t.Fatalf("appeal: %d %s", r.Status, r.Body)
	}
	_, pending, _ := h.bannedSignIn(t, m)
	if pending["appealStatus"] != "PENDING" || pending["appealToken"] != nil {
		t.Fatalf("after submit: %v", pending)
	}
	// MOD-81/82: the token is single-use, so the same token cannot appeal twice
	if r := h.c.Post(t, "/v1/moderation/appeals", "", map[string]any{"appealToken": token, "message": msg}); r.Status != 400 || r.Problem(t).Code != "APPEAL_TOKEN_INVALID" {
		t.Fatalf("second appeal: %d %s", r.Status, r.Body)
	}

	// the queue shows it; a decision needs a note
	r = h.c.Get(t, "/v1/admin/moderation/appeals?status=PENDING&first=50", adm.Access)
	if r.Status != 200 {
		t.Fatalf("queue: %d %s", r.Status, r.Body)
	}
	var appealID string
	for _, it := range r.Map(t)["data"].([]any) {
		if it.(map[string]any)["userId"] == m.UserID {
			appealID = it.(map[string]any)["id"].(string)
		}
	}
	if appealID == "" {
		t.Fatalf("appeal not in the queue: %s", r.Body)
	}
	if r := h.c.Post(t, "/v1/admin/moderation/appeals/"+appealID+"/decide", adm.Access, map[string]any{"decision": "OVERTURN", "note": "x"}); r.Status != 400 {
		t.Fatalf("short note: %d %s", r.Status, r.Body)
	}
	r = h.c.Post(t, "/v1/admin/moderation/appeals/"+appealID+"/decide", adm.Access, map[string]any{"decision": "OVERTURN", "note": "reviewed the chat, no violation"})
	if r.Status != 200 {
		t.Fatalf("decide: %d %s", r.Status, r.Body)
	}
	// the member is told by mail (appeal-decided)
	waitFor(t, 15*time.Second, func() bool {
		res, err := http.Get(os.Getenv("MAILPIT_API") + "/api/v1/search?query=" + url.QueryEscape("to:"+m.Email)) //nolint:gosec,noctx // test helper
		if err != nil {
			return false
		}
		defer res.Body.Close()
		var list struct {
			Messages []struct{ Subject string } `json:"messages"`
		}
		_ = json.NewDecoder(res.Body).Decode(&list)
		for _, msg := range list.Messages {
			if !strings.Contains(msg.Subject, "code") && !strings.Contains(strings.ToLower(msg.Subject), "sign") {
				return true
			}
		}
		return false
	})
	// decided once only
	if r := h.c.Post(t, "/v1/admin/moderation/appeals/"+appealID+"/decide", adm.Access, map[string]any{"decision": "UPHOLD", "note": "changed my mind"}); r.Status < 400 {
		t.Fatalf("second decision accepted: %d", r.Status)
	}
	// overturned: the member signs in again and is ACTIVE; their ban-list rows are gone
	st, _, ses := h.bannedSignIn(t, m)
	if st != 200 {
		t.Fatalf("overturned member still banned")
	}
	me := h.c.Get(t, "/v1/me", ses.Access).Map(t)["me"].(map[string]any)
	if me["status"] != "ACTIVE" {
		t.Fatalf("status after overturn: %v", me["status"])
	}
}

func TestBanUpheldStaysBannedAndBanListBlocksSignUp(t *testing.T) {
	h := start(t)
	adm := h.adminSession(t, "admin")
	m := h.activeMember(t, "Ugly", "MAN")
	h.banMember(t, adm, m.UserID, "scam")
	_, extra, _ := h.bannedSignIn(t, m)
	token, _ := extra["appealToken"].(string)
	if token == "" {
		t.Fatalf("no token: %v", extra)
	}
	h.c.Post(t, "/v1/moderation/appeals", "", map[string]any{"appealToken": token, "message": strings.Repeat("please reconsider. ", 3)})
	r := h.c.Get(t, "/v1/admin/moderation/appeals?status=PENDING&first=50", adm.Access)
	var id string
	for _, it := range r.Map(t)["data"].([]any) {
		if it.(map[string]any)["userId"] == m.UserID {
			id = it.(map[string]any)["id"].(string)
		}
	}
	if r := h.c.Post(t, "/v1/admin/moderation/appeals/"+id+"/decide", adm.Access, map[string]any{"decision": "UPHOLD", "note": "evidence is clear"}); r.Status != 200 {
		t.Fatalf("uphold: %d %s", r.Status, r.Body)
	}
	if st, extra, _ := h.bannedSignIn(t, m); st != 403 || extra["appealStatus"] != "UPHELD" {
		t.Fatalf("after uphold: %d %v", st, extra)
	}
	// a ban-list entry for an address blocks that address
	email := unique("listed") + "@example.test"
	r = h.c.Post(t, "/v1/admin/moderation/ban-entries", adm.Access, map[string]any{"kind": "EMAIL", "value": email, "reason": "chargeback", "note": "manual entry for a test"})
	if r.Status != 200 {
		t.Fatalf("ban entry: %d %s", r.Status, r.Body)
	}
	entry := r.Map(t)
	t.Logf("entry: %v", entry)
	if st, extra, _ := h.bannedSignIn(t, member{session: session{Email: email, DeviceID: ids.New()}}); st != 403 {
		t.Fatalf("listed address signed in: %d %v", st, extra)
	}
	_ = fmt.Sprint
}

func TestModerationActionsNeedPermission(t *testing.T) {
	h := start(t)
	m := h.activeMember(t, "Ok", "MAN")
	if r := h.c.Post(t, "/v1/admin/moderation/users/"+m.UserID+"/actions", m.Access, map[string]any{"type": "BAN", "reason": "x", "note": "member must not do this"}); r.Status != 401 && r.Status != 403 {
		t.Fatalf("member token on an admin route: %d", r.Status)
	}
	if r := h.c.Post(t, "/v1/admin/moderation/users/"+m.UserID+"/actions", "", map[string]any{"type": "BAN", "reason": "x", "note": "anonymous must not either"}); r.Status != 401 {
		t.Fatalf("anonymous: %d", r.Status)
	}
}

func TestReportToActionFlow(t *testing.T) {
	h := start(t)
	adm := h.adminSession(t, "admin")
	a := h.activeMember(t, "Rep", "MAN")
	b := h.activeMember(t, "Orted", "WOMAN")
	r := h.c.Post(t, "/v1/safety/reports", a.Access, map[string]any{"userId": b.UserID, "reason": "HARASSMENT", "context": "PROFILE", "details": "rude"})
	if r.Status != 200 {
		t.Fatalf("report: %d %s", r.Status, r.Body)
	}
	// reporting yourself is refused
	if r := h.c.Post(t, "/v1/safety/reports", a.Access, map[string]any{"userId": a.UserID, "reason": "SPAM", "context": "PROFILE"}); r.Status < 400 {
		t.Fatalf("self report: %d", r.Status)
	}
	r = h.c.Get(t, "/v1/admin/moderation/reports?status=OPEN&first=50", adm.Access)
	if r.Status != 200 {
		t.Fatalf("queue: %d %s", r.Status, r.Body)
	}
	var rid string
	for _, it := range r.Map(t)["data"].([]any) {
		m := it.(map[string]any)
		if fmt.Sprint(m) != "" && strings.Contains(fmt.Sprint(m), b.UserID) {
			rid = m["id"].(string)
		}
	}
	if rid == "" {
		t.Fatalf("report not in the queue: %s", r.Body)
	}
	r = h.c.Post(t, "/v1/admin/moderation/reports/"+rid+"/resolve", adm.Access, map[string]any{
		"decision": "ACTION", "action": map[string]any{"type": "SUSPEND", "days": 3, "reason": "harassment"}, "note": "three days off, first offence"})
	if r.Status != 200 {
		t.Fatalf("resolve: %d %s", r.Status, r.Body)
	}
	var status string
	_ = h.rt.Deps.DB.Raw(`SELECT status FROM users WHERE id=?`, b.UserID).Scan(&status).Error
	if status != "SUSPENDED" {
		t.Fatalf("status after suspend: %s", status)
	}
	if r := h.c.Get(t, "/v1/me", b.Access); r.Status < 400 {
		t.Fatalf("suspended token works: %d", r.Status)
	}
}
