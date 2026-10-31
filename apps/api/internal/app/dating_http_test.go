package app

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"strings"
	"testing"
	"time"

	"github.com/coder/websocket"

	"api/common/ids"
	"api/component/realtime"
	"api/internal/testutil"
)

// ---- dating helpers ----

type member struct {
	session
	Name string
}

// activeMember signs a member in and finishes their onboarding straight in the database (the
// onboarding endpoints are BP-2's tests): ACTIVE, location, two approved photos, a profile row.
func (h *harness) activeMember(t *testing.T, name, gender string, interestedIn ...string) member {
	t.Helper()
	s := h.signIn(t, unique("dt")+"@example.test", "")
	db := h.rt.Deps.DB
	uid := s.UserID
	if len(interestedIn) == 0 {
		interestedIn = []string{"MAN", "WOMAN", "NON_BINARY"}
	}
	arr := "{" + strings.Join(interestedIn, ",") + "}"
	mustExec(t, h, `UPDATE users SET status='ACTIVE', first_name=?, birthday='1995-05-05', birthday_confirmed_at=now(),
		gender=?, interested_in=?::text[], lat=10.78, lng=106.70, location_updated_at=now(), onboarding_completed_at=now(), last_active_at=now()
		WHERE id=?`, name, gender, arr, uid)
	mustExec(t, h, `INSERT INTO profiles (user_id, interests, verified_photo_ids, show_gender, show_recently_active, hide_age, hide_distance, incognito, created_at, updated_at)
		VALUES (?, '{}', '{}', true, true, false, false, false, now(), now()) ON CONFLICT DO NOTHING`, uid)
	mustExec(t, h, `INSERT INTO discovery_preferences (user_id, max_distance_km, age_min, age_max, widen_when_empty, created_at, updated_at)
		VALUES (?, 80, 18, 80, true, now(), now()) ON CONFLICT DO NOTHING`, uid)
	for pos := range 2 {
		mustExec(t, h, `INSERT INTO photos (id, user_id, file_id, storage_key, bucket, position, width, height, content_type, size_bytes, moderation_status, created_at, updated_at)
			VALUES (?, ?, ?, ?, 'test', ?, 800, 1000, 'image/jpeg', 1000, 'APPROVED', now(), now())`, ids.New(), uid, ids.New(), "photos/"+uid+"/"+fmt.Sprint(pos)+".jpg", pos)
	}
	_ = db
	return member{session: s, Name: name}
}

func mustExec(t *testing.T, h *harness, sql string, args ...any) {
	t.Helper()
	if err := h.rt.Deps.DB.WithContext(t.Context()).Exec(sql, args...).Error; err != nil {
		t.Fatalf("%s: %v", sql, err)
	}
}

func (h *harness) swipe(t *testing.T, who member, target member, action string) (int, map[string]any, string) {
	t.Helper()
	r := h.c.Post(t, "/v1/swipes", who.Access, map[string]any{"targetId": target.UserID, "action": action})
	if r.Status != 200 {
		return r.Status, nil, r.Problem(t).Code
	}
	return r.Status, r.Map(t), ""
}

// match makes a and b match (a likes first) and returns the match id.
func (h *harness) match(t *testing.T, a, b member) string {
	t.Helper()
	if st, _, code := h.swipe(t, a, b, "LIKE"); st != 200 {
		t.Fatalf("first like: %d %s", st, code)
	}
	st, body, code := h.swipe(t, b, a, "LIKE")
	if st != 200 || body["match"] == nil {
		t.Fatalf("second like: %d %s %v", st, code, body)
	}
	return body["match"].(map[string]any)["matchId"].(string)
}

func (h *harness) conversationOf(t *testing.T, who member, matchID string) string {
	t.Helper()
	r := h.c.Get(t, "/v1/matches/"+matchID+"/conversation", who.Access)
	if r.Status != 200 {
		t.Fatalf("match conversation: %d %s", r.Status, r.Body)
	}
	m := r.Map(t)
	if c, ok := m["conversation"].(map[string]any); ok {
		return c["id"].(string)
	}
	if id, ok := m["conversationId"].(string); ok {
		return id
	}
	t.Fatalf("no conversation id in %s", r.Body)
	return ""
}

func (h *harness) send(t *testing.T, who member, conv, text, clientID string) (int, map[string]any, string) {
	t.Helper()
	body := map[string]any{"clientMessageId": clientID, "text": text}
	r := h.c.Post(t, "/v1/conversations/"+conv+"/messages", who.Access, body)
	if r.Status != 200 {
		return r.Status, nil, r.Problem(t).Code
	}
	return r.Status, r.Map(t), ""
}

// socket is an open realtime connection collecting its frames.
type socket struct {
	frames chan realtime.Envelope
	cancel context.CancelFunc
}

func (h *harness) connect(t *testing.T, who member) *socket {
	t.Helper()
	srvURL := strings.Replace(h.c.Base, "http://", "ws://", 1)
	ctx, cancel := context.WithCancel(context.Background())
	t.Cleanup(cancel)
	ws, resp, err := websocket.Dial(ctx, srvURL+"/v1/realtime", &websocket.DialOptions{
		Subprotocols: []string{realtime.Subprotocol, "bearer." + who.Access},
		HTTPHeader:   http.Header{"X-Forwarded-For": []string{h.c.IP}},
	})
	if resp != nil && resp.Body != nil {
		_ = resp.Body.Close()
	}
	if err != nil {
		cancel()
		t.Fatalf("dial realtime: %v", err)
	}
	s := &socket{frames: make(chan realtime.Envelope, 64), cancel: cancel}
	go func() {
		defer func() { _ = ws.CloseNow() }()
		for {
			_, raw, err := ws.Read(ctx)
			if err != nil {
				return
			}
			var e realtime.Envelope
			if json.Unmarshal(raw, &e) == nil {
				s.frames <- e
			}
		}
	}()
	return s
}

// expect waits for a frame of typ.
func (s *socket) expect(t *testing.T, typ string) realtime.Envelope {
	t.Helper()
	deadline := time.After(5 * time.Second)
	for {
		select {
		case e := <-s.frames:
			if e.Type == typ {
				return e
			}
		case <-deadline:
			t.Fatalf("no %q frame within 5 s", typ)
		}
	}
}

func (s *socket) none(t *testing.T, typ string, wait time.Duration) {
	t.Helper()
	deadline := time.After(wait)
	for {
		select {
		case e := <-s.frames:
			if e.Type == typ {
				t.Fatalf("unexpected %q frame: %s", typ, e.Data)
			}
		case <-deadline:
			return
		}
	}
}

// ---- tests ----

func TestRealtimeRequiresAuth(t *testing.T) {
	h := start(t)
	if r := h.c.Get(t, "/v1/realtime", ""); r.Status != 401 {
		t.Fatalf("no token: %d", r.Status)
	}
	srvURL := strings.Replace(h.c.Base, "http://", "ws://", 1)
	_, resp, err := websocket.Dial(t.Context(), srvURL+"/v1/realtime", &websocket.DialOptions{Subprotocols: []string{realtime.Subprotocol, "bearer.garbage"}})
	if resp != nil && resp.Body != nil {
		_ = resp.Body.Close()
	}
	if err == nil || resp == nil || resp.StatusCode != 401 {
		t.Fatalf("bad token dial: %v %v", err, resp)
	}
}

func TestTwoMembersMatchChatAndRealtime(t *testing.T) {
	h := start(t)
	ana := h.activeMember(t, "Ana", "WOMAN", "MAN")
	ben := h.activeMember(t, "Ben", "MAN", "WOMAN")
	anaWS := h.connect(t, ana)
	benWS := h.connect(t, ben)

	// Ana likes, no match yet
	st, body, code := h.swipe(t, ana, ben, "LIKE")
	if st != 200 || body["match"] != nil {
		t.Fatalf("first like: %d %s %v", st, code, body)
	}
	// repeating it is idempotent and costs no like
	_, again, _ := h.swipe(t, ana, ben, "LIKE")
	if fmt.Sprint(again["limits"].(map[string]any)["likesRemaining"]) != fmt.Sprint(body["limits"].(map[string]any)["likesRemaining"]) {
		t.Fatalf("replay used a like: %v vs %v", again["limits"], body["limits"])
	}
	// another action on the same card conflicts
	if st, _, code := h.swipe(t, ana, ben, "PASS"); st != 409 || code != "ALREADY_SWIPED" {
		t.Fatalf("pass after like: %d %s", st, code)
	}

	// Ben likes back: match in the response, match.created to Ana's socket only
	st, body, code = h.swipe(t, ben, ana, "LIKE")
	if st != 200 || body["match"] == nil {
		t.Fatalf("mutual like: %d %s %v", st, code, body)
	}
	matchID := body["match"].(map[string]any)["matchId"].(string)
	ev := anaWS.expect(t, "match.created")
	if !strings.Contains(string(ev.Data), matchID) {
		t.Fatalf("event for another match: %s", ev.Data)
	}
	benWS.none(t, "match.created", 300*time.Millisecond)

	// both see the match; both left each other's deck
	for _, m := range []member{ana, ben} {
		r := h.c.Get(t, "/v1/matches", m.Access)
		if r.Status != 200 || len(r.Map(t)["data"].([]any)) != 1 {
			t.Fatalf("%s matches: %d %s", m.Name, r.Status, r.Body)
		}
	}
	if r := h.c.Get(t, "/v1/discovery/deck", ana.Access); strings.Contains(string(r.Body), ben.UserID) {
		t.Fatal("matched member still in the deck")
	}

	// conversation + message
	conv := h.conversationOf(t, ana, matchID)
	if other := h.conversationOf(t, ben, matchID); other != conv {
		t.Fatalf("two conversations for one match: %s %s", conv, other)
	}
	st, msg, code := h.send(t, ana, conv, "hello Ben", "c-1")
	if st != 200 {
		t.Fatalf("send: %d %s", st, code)
	}
	id := msg["message"].(map[string]any)["id"].(string)
	benEv := benWS.expect(t, "messageAdded")
	if !strings.Contains(string(benEv.Data), "hello Ben") {
		t.Fatalf("event %s", benEv.Data)
	}
	anaWS.expect(t, "messageAdded") // the sender's other devices

	// idempotent on clientMessageId
	_, dup, _ := h.send(t, ana, conv, "hello Ben", "c-1")
	if dup["message"].(map[string]any)["id"] != id {
		t.Fatalf("duplicate created a second message")
	}
	r := h.c.Get(t, "/v1/conversations/"+conv+"/messages", ben.Access)
	if data := r.Map(t)["data"].([]any); r.Status != 200 || len(data) != 1 {
		t.Fatalf("history: %d %s", r.Status, r.Body)
	}

	// read receipt reaches Ana
	if r := h.c.Post(t, "/v1/conversations/"+conv+"/read", ben.Access, map[string]any{"messageId": id}); r.Status != 200 {
		t.Fatalf("read: %d %s", r.Status, r.Body)
	}
	anaWS.expect(t, "conversationRead")

	// unsend within the window hides it for both
	if r := h.c.Post(t, "/v1/messages/"+id+"/unsend", ana.Access, nil); r.Status != 200 {
		t.Fatalf("unsend: %d %s", r.Status, r.Body)
	}
	benWS.expect(t, "messageUnsent")
	// the recipient cannot unsend someone else's message
	_, m2, _ := h.send(t, ben, conv, "hi Ana", "c-2")
	if r := h.c.Post(t, "/v1/messages/"+m2["message"].(map[string]any)["id"].(string)+"/unsend", ana.Access, nil); r.Status != 404 {
		t.Fatalf("unsend of another's message: %d", r.Status)
	}

	// validation
	if st, _, code := h.send(t, ana, conv, "   ", "c-3"); st < 400 {
		t.Fatalf("empty message accepted %d %s", st, code)
	}
	if st, _, code := h.send(t, ana, conv, strings.Repeat("x", 5000), "c-4"); st < 400 {
		t.Fatalf("5000 chars accepted %d %s", st, code)
	}
	// an outsider cannot read or write the conversation
	eve := h.activeMember(t, "Eve", "WOMAN")
	if r := h.c.Get(t, "/v1/conversations/"+conv+"/messages", eve.Access); r.Status != 404 {
		t.Fatalf("outsider read: %d", r.Status)
	}
	if st, _, _ := h.send(t, eve, conv, "psst", "c-5"); st != 404 {
		t.Fatalf("outsider send: %d", st)
	}
}

func TestOffensiveTextNeedsConfirmation(t *testing.T) {
	h := start(t)
	a := h.activeMember(t, "Cy", "MAN")
	b := h.activeMember(t, "Di", "WOMAN")
	conv := h.conversationOf(t, a, h.match(t, a, b))
	st, _, code := h.send(t, a, conv, "you are a b1tch", "o-1")
	if st != 409 && st != 400 && st != 422 || code != "CONFIRM_REQUIRED" {
		t.Fatalf("risky text sent without confirmation: %d %s", st, code)
	}
	r := h.c.Post(t, "/v1/conversations/"+conv+"/messages", a.Access, map[string]any{"clientMessageId": "o-1", "text": "you are a b1tch", "confirmed": true})
	if r.Status != 200 {
		t.Fatalf("confirmed send: %d %s", r.Status, r.Body)
	}
}

func TestUnmatchRemovesTheMatchForBoth(t *testing.T) {
	h := start(t)
	a := h.activeMember(t, "Eli", "MAN")
	b := h.activeMember(t, "Fay", "WOMAN")
	aWS, bWS := h.connect(t, a), h.connect(t, b)
	id := h.match(t, a, b)
	conv := h.conversationOf(t, a, id)
	if r := h.c.Post(t, "/v1/matches/"+id+"/unmatch", b.Access, nil); r.Status != 200 {
		t.Fatalf("unmatch: %d %s", r.Status, r.Body)
	}
	aWS.expect(t, "match.removed")
	bWS.expect(t, "match.removed")
	for _, m := range []member{a, b} {
		if r := h.c.Get(t, "/v1/matches", m.Access); len(r.Map(t)["data"].([]any)) != 0 {
			t.Fatalf("%s still sees it", m.Name)
		}
	}
	if st, _, code := h.send(t, a, conv, "still there?", "u-1"); st < 400 {
		t.Fatalf("message to an unmatched conversation: %d %s", st, code)
	}
	// a second unmatch is NOT_FOUND
	if r := h.c.Post(t, "/v1/matches/"+id+"/unmatch", a.Access, nil); r.Status != 404 {
		t.Fatalf("second unmatch: %d", r.Status)
	}
}

func TestBlockEndsMatchAndChat(t *testing.T) {
	h := start(t)
	a := h.activeMember(t, "Gus", "MAN")
	b := h.activeMember(t, "Hal", "WOMAN")
	id := h.match(t, a, b)
	conv := h.conversationOf(t, a, id)
	if r := h.c.Post(t, "/v1/safety/blocks", a.Access, map[string]any{"userId": b.UserID}); r.Status != 200 {
		t.Fatalf("block: %d %s", r.Status, r.Body)
	}
	for _, m := range []member{a, b} {
		if r := h.c.Get(t, "/v1/matches", m.Access); len(r.Map(t)["data"].([]any)) != 0 {
			t.Fatalf("%s still has the match after a block", m.Name)
		}
	}
	if st, _, _ := h.send(t, b, conv, "why", "b-2"); st < 400 {
		t.Fatalf("blocked member can still write: %d", st)
	}
	// neither can see the other's profile
	if r := h.c.Get(t, "/v1/profiles/"+a.UserID, b.Access); r.Status != 404 {
		t.Fatalf("blocker's profile visible: %d", r.Status)
	}
	if r := h.c.Get(t, "/v1/profiles/"+b.UserID, a.Access); r.Status != 404 {
		t.Fatalf("blocked profile visible: %d", r.Status)
	}
	// a blocked pair cannot swipe on each other (a fresh pair: a swipe that exists replays)
	c := h.activeMember(t, "Cat", "WOMAN")
	if r := h.c.Post(t, "/v1/safety/blocks", a.Access, map[string]any{"userId": c.UserID}); r.Status != 200 {
		t.Fatalf("block c: %d %s", r.Status, r.Body)
	}
	if st, _, code := h.swipe(t, c, a, "LIKE"); st != 404 {
		t.Fatalf("swipe on blocker: %d %s", st, code)
	}
	if st, _, code := h.swipe(t, a, c, "LIKE"); st != 404 {
		t.Fatalf("swipe on blocked: %d %s", st, code)
	}
}

func TestConcurrentMutualLikesCreateOneMatch(t *testing.T) {
	h := start(t)
	a := h.activeMember(t, "Ivy", "WOMAN")
	b := h.activeMember(t, "Jon", "MAN")
	type res struct {
		st    int
		match any
	}
	out := make(chan res, 2)
	for _, p := range [][2]member{{a, b}, {b, a}} {
		go func() {
			st, body, _ := h.swipe(t, p[0], p[1], "LIKE")
			var m any
			if body != nil {
				m = body["match"]
			}
			out <- res{st, m}
		}()
	}
	r1, r2 := <-out, <-out
	if r1.st != 200 || r2.st != 200 {
		t.Fatalf("%+v %+v", r1, r2)
	}
	if r1.match == nil && r2.match == nil {
		t.Fatal("neither response reports the match")
	}
	var n int64
	if err := h.rt.Deps.DB.Raw(`SELECT count(*) FROM matches WHERE (user_low_id=? AND user_high_id=?) OR (user_low_id=? AND user_high_id=?)`, a.UserID, b.UserID, b.UserID, a.UserID).Scan(&n).Error; err != nil || n != 1 {
		t.Fatalf("match rows %d %v", n, err)
	}
}

func TestSwipeGuardsOverHTTP(t *testing.T) {
	h := start(t)
	a := h.activeMember(t, "Kai", "MAN")
	// unknown, self
	if r := h.c.Post(t, "/v1/swipes", a.Access, map[string]any{"targetId": ids.New(), "action": "LIKE"}); r.Status != 404 {
		t.Fatalf("unknown target: %d", r.Status)
	}
	if r := h.c.Post(t, "/v1/swipes", a.Access, map[string]any{"targetId": a.UserID, "action": "LIKE"}); r.Status != 404 {
		t.Fatalf("self swipe: %d", r.Status)
	}
	if r := h.c.Post(t, "/v1/swipes", a.Access, map[string]any{"targetId": a.UserID, "action": "SHOVE"}); r.Status != 400 && r.Status != 422 {
		t.Fatalf("bad action: %d", r.Status)
	}
	if r := h.c.Post(t, "/v1/swipes", "", map[string]any{"targetId": a.UserID, "action": "LIKE"}); r.Status != 401 {
		t.Fatalf("anonymous: %d", r.Status)
	}
	// a member still onboarding cannot swipe
	raw := h.signIn(t, unique("onb")+"@example.test", "")
	r := h.c.Post(t, "/v1/swipes", raw.Access, map[string]any{"targetId": a.UserID, "action": "LIKE"})
	if r.Status != 403 || r.Problem(t).Code != "ONBOARDING_REQUIRED" {
		t.Fatalf("onboarding swipe: %d %s", r.Status, r.Body)
	}
}

func TestFreeLikeAllowanceAndRewindNeedsPlan(t *testing.T) {
	h := start(t)
	a := h.activeMember(t, "Lou", "MAN")
	var targets []member
	for i := range 3 {
		targets = append(targets, h.activeMember(t, fmt.Sprintf("T%d", i), "WOMAN"))
	}
	r := h.c.Get(t, "/v1/swipes/limits", a.Access)
	lim := r.Map(t)["limits"].(map[string]any)
	remaining, ok := lim["likesRemaining"].(float64)
	if !ok || remaining < 1 {
		t.Fatalf("free plan likes: %v", lim)
	}
	if st, body, _ := h.swipe(t, a, targets[0], "LIKE"); st != 200 || body["limits"].(map[string]any)["likesRemaining"].(float64) != remaining-1 {
		t.Fatalf("like did not use one: %d %v", st, body)
	}
	// a free member cannot rewind
	if r := h.c.Post(t, "/v1/swipes/rewind", a.Access, nil); r.Status != 403 || r.Problem(t).Code != "ENTITLEMENT_REQUIRED" {
		t.Fatalf("free rewind: %d %s", r.Status, r.Body)
	}
	// passes are free
	if st, body, _ := h.swipe(t, a, targets[1], "PASS"); st != 200 || body["limits"].(map[string]any)["likesRemaining"].(float64) != remaining-1 {
		t.Fatalf("pass used a like: %d %v", st, body)
	}
}

func TestPauseHidesFromDeckAndBlocksSwiping(t *testing.T) {
	h := start(t)
	a := h.activeMember(t, "Max", "MAN")
	b := h.activeMember(t, "Nia", "WOMAN")
	if r := h.c.Post(t, "/v1/profile/pause", b.Access, nil); r.Status != 200 {
		t.Fatalf("pause: %d %s", r.Status, r.Body)
	}
	if st, _, code := h.swipe(t, b, a, "LIKE"); st != 403 || code != "PROFILE_PAUSED" {
		t.Fatalf("paused swipe: %d %s", st, code)
	}
	if r := h.c.Post(t, "/v1/profile/resume", b.Access, nil); r.Status != 200 {
		t.Fatalf("resume: %d %s", r.Status, r.Body)
	}
	var status string
	_ = h.rt.Deps.DB.Raw(`SELECT status FROM users WHERE id=?`, b.UserID).Scan(&status).Error
	if status != "ACTIVE" {
		t.Fatalf("status after resume: %s", status)
	}
}

func deckIDs(t *testing.T, h *harness, who member) []string {
	t.Helper()
	r := h.c.Get(t, "/v1/discovery/deck?first=40", who.Access)
	if r.Status != 200 {
		t.Fatalf("deck: %d %s", r.Status, r.Body)
	}
	var out []string
	for _, c := range r.Map(t)["cards"].([]any) {
		out = append(out, c.(map[string]any)["userId"].(string))
	}
	return out
}

func contains(l []string, v string) bool {
	for _, x := range l {
		if x == v {
			return true
		}
	}
	return false
}

// The deck shows an eligible candidate (gender, age, distance, photos) and nobody else.
func TestDeckShowsEligibleCandidatesOnly(t *testing.T) {
	h := start(t)
	ana := h.activeMember(t, "Ana", "WOMAN", "MAN")
	ben := h.activeMember(t, "Ben", "MAN", "WOMAN")
	wrongGender := h.activeMember(t, "Wen", "WOMAN", "MAN") // Ana wants men
	notInterested := h.activeMember(t, "Nik", "MAN", "MAN") // does not want women
	noPhotos := h.activeMember(t, "Nop", "MAN", "WOMAN")
	mustExec(t, h, `UPDATE photos SET deleted_at=now() WHERE user_id=?`, noPhotos.UserID)
	far := h.activeMember(t, "Far", "MAN", "WOMAN")
	mustExec(t, h, `UPDATE users SET lat=48.85, lng=2.35 WHERE id=?`, far.UserID)
	paused := h.activeMember(t, "Pau", "MAN", "WOMAN")
	// its own corner, so members of other tests and earlier runs never push Ben off the page
	lat, lng := corner()
	h.placeAt(t, lat, lng, ana, ben, wrongGender, notInterested, noPhotos, paused)
	h.c.Post(t, "/v1/profile/pause", paused.Access, nil)
	got := deckIDs(t, h, ana)
	if !contains(got, ben.UserID) {
		t.Fatalf("eligible member missing from the deck: %v", got)
	}
	if contains(got, ana.UserID) {
		t.Fatal("own card in the deck")
	}
	for name, m := range map[string]member{"wrong gender": wrongGender, "not interested in her": notInterested, "no approved photos": noPhotos, "paused": paused} {
		if contains(got, m.UserID) {
			t.Errorf("%s in the deck", name)
		}
	}
	if contains(got, far.UserID) {
		t.Log("a member 9000 km away appears: widening is on by default (DIS-21)")
	}
	// anyone Ana swipes leaves the deck (DIS-3)
	h.swipe(t, ana, ben, "PASS")
	if contains(deckIDs(t, h, ana), ben.UserID) {
		t.Fatal("swiped member still in the deck")
	}
}

func testutilCode(t *testing.T, to string) string { return testutil.MailpitCode(t, to) }

func (h *harness) photoIDs(t *testing.T, who member) []string {
	t.Helper()
	r := h.c.Get(t, "/v1/photos", who.Access)
	if r.Status != 200 {
		t.Fatalf("photos: %d %s", r.Status, r.Body)
	}
	var out []string
	for _, p := range r.Map(t)["photos"].([]any) {
		out = append(out, p.(map[string]any)["id"].(string))
	}
	return out
}

func TestPhotoReorderAndDelete(t *testing.T) {
	h := start(t)
	a := h.activeMember(t, "Pho", "MAN")
	got := h.photoIDs(t, a)
	if len(got) != 2 {
		t.Fatalf("photos %v", got)
	}
	// reorder swaps main
	r := h.c.Put(t, "/v1/photos/order", a.Access, map[string]any{"photoIds": []string{got[1], got[0]}})
	if r.Status != 200 {
		t.Fatalf("reorder: %d %s", r.Status, r.Body)
	}
	if now := h.photoIDs(t, a); now[0] != got[1] {
		t.Fatalf("order not applied: %v", now)
	}
	// a partial / foreign list is refused
	if r := h.c.Put(t, "/v1/photos/order", a.Access, map[string]any{"photoIds": []string{got[0]}}); r.Status < 400 {
		t.Fatalf("partial order accepted: %d", r.Status)
	}
	b := h.activeMember(t, "Oth", "MAN")
	if r := h.c.Put(t, "/v1/photos/order", a.Access, map[string]any{"photoIds": append(h.photoIDs(t, b), got[0])}); r.Status < 400 {
		t.Fatalf("foreign photo order accepted: %d", r.Status)
	}
	// another member cannot delete my photo
	if r := h.c.Delete(t, "/v1/photos/"+got[0], b.Access); r.Status != 404 {
		t.Fatalf("foreign delete: %d", r.Status)
	}
	// a profile keeps its minimum of photos
	r = h.c.Delete(t, "/v1/photos/"+got[0], a.Access)
	if r.Status != 400 || r.Problem(t).Code != "PHOTOS_MIN" {
		t.Fatalf("delete below the minimum: %d %s", r.Status, r.Body)
	}
}

func TestPauseResumeNeverUnbans(t *testing.T) {
	h := start(t)
	adm := h.adminSession(t, "admin")
	a := h.activeMember(t, "Pau", "MAN")
	if r := h.c.Post(t, "/v1/profile/pause", a.Access, nil); r.Status != 200 {
		t.Fatalf("pause: %d %s", r.Status, r.Body)
	}
	// pausing twice is idempotent
	if r := h.c.Post(t, "/v1/profile/pause", a.Access, nil); r.Status != 200 {
		t.Fatalf("second pause: %d %s", r.Status, r.Body)
	}
	h.banMember(t, adm, a.UserID, "harassment")
	var status string
	_ = h.rt.Deps.DB.Raw(`SELECT status FROM users WHERE id=?`, a.UserID).Scan(&status).Error
	if status != "BANNED" {
		t.Fatalf("status after ban: %s", status)
	}
	// the stale paused_at left on the profile must not let a resume (or a restore) bring the member back
	h.resetCooldown(t, a.Email)
	_, _, s := h.bannedSignIn(t, a)
	if s.Access != "" {
		t.Fatal("banned member signed in")
	}
}
