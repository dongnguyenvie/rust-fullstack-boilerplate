package app

// HTTP tests of the kept behaviour (BP-1): phone sign-in, members directory, chats and realtime,
// gallery, block / report, store purchases, admin audit. They run on the test stack in both deploy
// modes (ENG-441, ENG-565).

import (
	"bytes"
	"context"
	"fmt"
	"image"
	"image/color"
	"image/jpeg"
	"io"
	"math/rand/v2"
	"net/http"
	"strings"
	"testing"
	"time"

	"api/common/ids"
	"api/component/storeverify"
	"api/internal/config"
	"api/internal/enum"
	"api/internal/testutil"
	"api/module/subscriptions/model"
)

// ---- phone sign-in (sandbox) ----

// ACC-150..155: with SMS_PROVIDER=email the code is mailed to <digits>@phone.test (Mailpit).
func TestMemberPhoneOtpSignIn(t *testing.T) {
	h := start(t, func(c *config.Config) { c.SMS.Provider = "email"; c.SMS.EmailDomain = "phone.test" })
	digits := fmt.Sprintf("8490%07d", rand.IntN(10_000_000)) //nolint:gosec // a test phone number, not a secret
	r := h.c.Post(t, "/v1/auth/phone-otp", "", map[string]any{"phone": "+" + digits, "locale": "en"})
	if r.Status != 200 {
		t.Fatalf("request phone otp: %d %s", r.Status, r.Body)
	}
	ch := r.Map(t)["challenge"].(map[string]any)["challengeId"].(string)
	code := testutil.MailpitCode(t, digits+"@phone.test")
	if r := h.c.Post(t, "/v1/auth/phone-otp/verify", "", map[string]any{
		"challengeId": ch, "code": "000000", "consent": h.consent(t), "device": map[string]any{"deviceId": ids.New(), "platform": "IOS"},
	}); r.Status < 400 && code != "000000" {
		t.Fatalf("a wrong code signed in: %d %s", r.Status, r.Body)
	}
	r = h.c.Post(t, "/v1/auth/phone-otp/verify", "", map[string]any{
		"challengeId": ch, "code": code, "consent": h.consent(t), "device": map[string]any{"deviceId": ids.New(), "platform": "ANDROID"},
	})
	if r.Status != 200 {
		t.Fatalf("verify phone otp: %d %s", r.Status, r.Body)
	}
	ses := r.Map(t)["session"].(map[string]any)
	if ses["isNewUser"] != true || ses["accessToken"] == "" {
		t.Fatalf("session: %v", ses)
	}
}

// ---- members directory (ACC-180..195) ----

func memberNames(t *testing.T, r testutil.Resp) []string {
	t.Helper()
	if r.Status != 200 {
		t.Fatalf("members: %d %s", r.Status, r.Body)
	}
	var names []string
	for _, x := range r.Map(t)["data"].([]any) {
		names = append(names, x.(map[string]any)["name"].(string))
	}
	return names
}

func TestMembersDirectory(t *testing.T) {
	h := start(t)
	tag := "Dir" + strings.ReplaceAll(ids.New(), "-", "")[20:32]
	viewer := h.activeMember(t, tag+"Viewer", "")
	a := h.activeMember(t, tag+"Aaa", "")
	b := h.activeMember(t, tag+"Bbb", "")
	blocked := h.activeMember(t, tag+"Blocked", "")
	blocker := h.activeMember(t, tag+"Blocker", "")
	onboarding := h.signIn(t, unique("dir")+"@example.test", "")
	_ = onboarding
	banned := h.activeMember(t, tag+"Banned", "")
	mustExec(t, h, `UPDATE users SET status='BANNED' WHERE id=?`, banned.UserID)

	if r := h.c.Post(t, "/v1/safety/blocks", viewer.Access, map[string]any{"userId": blocked.UserID}); r.Status != 200 {
		t.Fatalf("block: %d %s", r.Status, r.Body)
	}
	if r := h.c.Post(t, "/v1/safety/blocks", blocker.Access, map[string]any{"userId": viewer.UserID}); r.Status != 200 {
		t.Fatalf("block: %d %s", r.Status, r.Body)
	}

	names := memberNames(t, h.c.Get(t, "/v1/members?query="+tag+"&first=50", viewer.Access))
	if len(names) != 2 {
		t.Fatalf("self, blocked both ways and non-active members must be hidden: %v", names)
	}
	// newest first
	if names[0] != tag+"Bbb" || names[1] != tag+"Aaa" {
		t.Fatalf("order %v", names)
	}
	// cursor paging
	r := h.c.Get(t, "/v1/members?query="+tag+"&first=1", viewer.Access)
	if got := memberNames(t, r); len(got) != 1 || got[0] != tag+"Bbb" {
		t.Fatalf("page 1: %v", got)
	}
	pi := r.Map(t)["pageInfo"].(map[string]any)
	if pi["hasNextPage"] != true {
		t.Fatalf("pageInfo %v", pi)
	}
	r = h.c.Get(t, "/v1/members?query="+tag+"&first=1&after="+pi["endCursor"].(string), viewer.Access)
	if got := memberNames(t, r); len(got) != 1 || got[0] != tag+"Aaa" {
		t.Fatalf("page 2: %v", got)
	}

	// one member
	if r := h.c.Get(t, "/v1/members/"+a.UserID, viewer.Access); r.Status != 200 {
		t.Fatalf("member: %d %s", r.Status, r.Body)
	}
	for name, id := range map[string]string{"blocked": blocked.UserID, "blocker": blocker.UserID, "banned": banned.UserID} {
		if r := h.c.Get(t, "/v1/members/"+id, viewer.Access); r.Status != 404 {
			t.Fatalf("%s member must be NOT_FOUND: %d %s", name, r.Status, r.Body)
		}
	}
	_ = b
	if r := h.c.Get(t, "/v1/members", ""); r.Status != 401 {
		t.Fatalf("anonymous: %d", r.Status)
	}
}

// ---- chats, messages, realtime (CHA-123..127) ----

func (h *harness) openConversation(t *testing.T, token, memberID string) string {
	t.Helper()
	r := h.c.Post(t, "/v1/conversations", token, map[string]any{"memberId": memberID})
	if r.Status != 200 {
		t.Fatalf("createConversation: %d %s", r.Status, r.Body)
	}
	return r.Map(t)["conversation"].(map[string]any)["id"].(string)
}

func TestConversationsAndMessages(t *testing.T) {
	h := start(t)
	a := h.activeMember(t, "Cha", "")
	b := h.activeMember(t, "Chb", "")

	sockB := dialRealtime(t, h.c.Base, h.c.IP, b.Access)
	sockB.ready(t, h.rt.Hub, b.UserID)

	id := h.openConversation(t, a.Access, b.UserID)
	if again := h.openConversation(t, a.Access, b.UserID); again != id {
		t.Fatalf("a second createConversation returned %s, want %s", again, id)
	}
	if back := h.openConversation(t, b.Access, a.UserID); back != id {
		t.Fatalf("the other side got %s, want %s", back, id)
	}
	if r := h.c.Post(t, "/v1/conversations", a.Access, map[string]any{"memberId": a.UserID}); r.Status < 400 || r.Problem(t).Code != "INVALID_TARGET" {
		t.Fatalf("oneself: %d %s", r.Status, r.Body)
	}
	if r := h.c.Post(t, "/v1/conversations", a.Access, map[string]any{"memberId": ids.New()}); r.Status != 404 {
		t.Fatalf("unknown member: %d %s", r.Status, r.Body)
	}

	// send, retry with the same clientMessageId, read
	cm := ids.New()
	r := h.c.Post(t, "/v1/conversations/"+id+"/messages", a.Access, map[string]any{"clientMessageId": cm, "text": "  hello  "})
	if r.Status != 200 {
		t.Fatalf("send: %d %s", r.Status, r.Body)
	}
	msg := r.Map(t)["message"].(map[string]any)
	if msg["text"] != "hello" || msg["mine"] != true {
		t.Fatalf("message %v", msg)
	}
	r = h.c.Post(t, "/v1/conversations/"+id+"/messages", a.Access, map[string]any{"clientMessageId": cm, "text": "  hello  "})
	if r.Status != 200 || r.Map(t)["message"].(map[string]any)["id"] != msg["id"] {
		t.Fatalf("retry must return the same message: %d %s", r.Status, r.Body)
	}
	if r := h.c.Post(t, "/v1/conversations/"+id+"/messages", a.Access, map[string]any{"clientMessageId": ids.New(), "text": "   "}); r.Status < 400 {
		t.Fatalf("an empty message was sent: %d", r.Status)
	}

	// realtime: the recipient's socket gets messageAdded
	deadline := time.After(5 * time.Second)
	for got := false; !got; {
		select {
		case e := <-sockB.frames:
			got = e.Type == "messageAdded"
		case <-deadline:
			t.Fatal("no messageAdded frame on the recipient's socket")
		}
	}

	if r := h.c.Get(t, "/v1/conversations/"+id+"/messages", b.Access); r.Status != 200 || len(r.Map(t)["data"].([]any)) != 1 {
		t.Fatalf("messages: %d %s", r.Status, r.Body)
	}
	if r := h.c.Get(t, "/v1/conversations/unread-summary", b.Access); r.Status != 200 {
		t.Fatalf("unread: %d %s", r.Status, r.Body)
	}
	if r := h.c.Post(t, "/v1/conversations/"+id+"/read", b.Access, map[string]any{"messageId": msg["id"]}); r.Status != 200 {
		t.Fatalf("read: %d %s", r.Status, r.Body)
	}
	// an outsider sees nothing
	c := h.activeMember(t, "Chc", "")
	if r := h.c.Get(t, "/v1/conversations/"+id+"/messages", c.Access); r.Status != 404 && r.Status != 403 {
		t.Fatalf("outsider read: %d %s", r.Status, r.Body)
	}
	if r := h.c.Post(t, "/v1/conversations/"+id+"/messages", c.Access, map[string]any{"clientMessageId": ids.New(), "text": "hi"}); r.Status != 404 && r.Status != 403 {
		t.Fatalf("outsider send: %d %s", r.Status, r.Body)
	}
}

// CHA-125: blocked either way → CHAT_NOT_ALLOWED, also for a conversation that already exists, and
// sending stops.
func TestChatNotAllowedWhenBlocked(t *testing.T) {
	h := start(t)
	a := h.activeMember(t, "Bla", "")
	b := h.activeMember(t, "Blb", "")
	c := h.activeMember(t, "Blc", "")
	id := h.openConversation(t, a.Access, b.UserID)

	if r := h.c.Post(t, "/v1/safety/blocks", a.Access, map[string]any{"userId": b.UserID}); r.Status != 200 {
		t.Fatalf("block: %d %s", r.Status, r.Body)
	}
	for who, tok := range map[string]string{"blocker": a.Access, "blocked": b.Access} {
		other := b.UserID
		if who == "blocked" {
			other = a.UserID
		}
		r := h.c.Post(t, "/v1/conversations", tok, map[string]any{"memberId": other})
		if r.Status < 400 || r.Problem(t).Code != "CHAT_NOT_ALLOWED" {
			t.Fatalf("%s: %d %s", who, r.Status, r.Body)
		}
	}
	if r := h.c.Post(t, "/v1/conversations/"+id+"/messages", b.Access, map[string]any{"clientMessageId": ids.New(), "text": "hi"}); r.Status < 400 {
		t.Fatalf("a blocked member sent a message: %d %s", r.Status, r.Body)
	}
	// an unrelated pair is fine
	h.openConversation(t, a.Access, c.UserID)
}

// ---- gallery (PHO-1..12) ----

func jpegBytes(t *testing.T, w, hgt int) []byte {
	t.Helper()
	img := image.NewRGBA(image.Rect(0, 0, w, hgt))
	for x := 0; x < w; x++ {
		for y := 0; y < hgt; y++ {
			img.Set(x, y, color.RGBA{R: uint8(x), G: uint8(y), B: 90, A: 255})
		}
	}
	var buf bytes.Buffer
	if err := jpeg.Encode(&buf, img, nil); err != nil {
		t.Fatal(err)
	}
	return buf.Bytes()
}

// uploadPhoto runs presign → PUT → confirm and returns the confirm response.
func (h *harness) uploadPhoto(t *testing.T, token string, body []byte, w, hgt, position int) testutil.Resp {
	t.Helper()
	r := h.c.Post(t, "/v1/photos/uploads", token, map[string]any{"contentType": "image/jpeg", "sizeBytes": len(body)})
	if r.Status != 200 {
		return r // the caller checks the refusal (PHOTOS_MAX is decided at presign)
	}
	up := r.Map(t)
	put, _ := http.NewRequestWithContext(context.Background(), http.MethodPut, up["url"].(string), bytes.NewReader(body))
	if hs, ok := up["headers"].(map[string]any); ok {
		for k, v := range hs {
			put.Header.Set(k, fmt.Sprint(v))
		}
	}
	put.Header.Set("Content-Type", "image/jpeg")
	res, err := http.DefaultClient.Do(put)
	if err != nil {
		t.Fatal(err)
	}
	out, _ := io.ReadAll(res.Body)
	_ = res.Body.Close()
	if res.StatusCode/100 != 2 {
		t.Fatalf("PUT to MinIO: %d %s", res.StatusCode, out)
	}
	return h.c.Post(t, "/v1/photos", token, map[string]any{"uploadId": up["uploadId"], "width": w, "height": hgt, "position": position})
}

func TestGalleryUploadConfirmListDelete(t *testing.T) {
	h := start(t)
	m := h.signIn(t, unique("gal")+"@example.test", "")
	body := jpegBytes(t, 400, 500)

	if r := h.c.Post(t, "/v1/photos/uploads", "", map[string]any{"contentType": "image/jpeg", "sizeBytes": 10}); r.Status != 401 {
		t.Fatalf("anonymous: %d", r.Status)
	}
	if r := h.c.Post(t, "/v1/photos/uploads", m.Access, map[string]any{"contentType": "application/pdf", "sizeBytes": 10}); r.Status < 400 {
		t.Fatalf("a pdf was accepted: %d", r.Status)
	}

	var photoIDs []string
	for pos := range 2 {
		r := h.uploadPhoto(t, m.Access, body, 400, 500, pos)
		if r.Status != 200 {
			t.Fatalf("confirm: %d %s", r.Status, r.Body)
		}
		p := r.Map(t)["photo"].(map[string]any)
		photoIDs = append(photoIDs, p["id"].(string))
	}
	r := h.c.Get(t, "/v1/photos", m.Access)
	if r.Status != 200 || len(r.Map(t)["data"].([]any)) != 2 {
		t.Fatalf("list: %d %s", r.Status, r.Body)
	}

	// too small a picture is refused
	small := jpegBytes(t, 100, 100)
	if r := h.uploadPhoto(t, m.Access, small, 100, 100, 2); r.Status < 400 {
		t.Fatalf("a 100px photo was accepted: %d %s", r.Status, r.Body)
	}

	// reorder: a missing id is INVALID_ORDER, the full list works
	if r := h.c.Put(t, "/v1/photos/order", m.Access, map[string]any{"ids": []string{photoIDs[0]}}); r.Status < 400 || r.Problem(t).Code != "INVALID_ORDER" {
		t.Fatalf("partial order: %d %s", r.Status, r.Body)
	}
	if r := h.c.Put(t, "/v1/photos/order", m.Access, map[string]any{"ids": []string{photoIDs[1], photoIDs[0]}}); r.Status != 200 {
		t.Fatalf("reorder: %d %s", r.Status, r.Body)
	}
	if first := h.c.Get(t, "/v1/photos", m.Access).Map(t)["data"].([]any)[0].(map[string]any)["id"]; first != photoIDs[1] {
		t.Fatalf("order not applied: %v", first)
	}

	// somebody else cannot delete it; the owner can, also the last photo
	other := h.signIn(t, unique("gal2")+"@example.test", "")
	if r := h.c.Delete(t, "/v1/photos/"+photoIDs[0], other.Access); r.Status != 404 && r.Status != 403 {
		t.Fatalf("another member deleted a photo: %d %s", r.Status, r.Body)
	}
	for _, id := range photoIDs {
		if r := h.c.Delete(t, "/v1/photos/"+id, m.Access); r.Status != 200 {
			t.Fatalf("delete: %d %s", r.Status, r.Body)
		}
	}
	if r := h.c.Get(t, "/v1/photos", m.Access); len(r.Map(t)["data"].([]any)) != 0 {
		t.Fatalf("gallery not empty: %s", r.Body)
	}
}

func TestGalleryLimitAndMemberPhotos(t *testing.T) {
	h := start(t)
	m := h.activeMember(t, "Galfull", "")
	viewer := h.activeMember(t, "Galview", "")
	for pos := 2; pos < 8; pos++ {
		mustExec(t, h, `INSERT INTO photos (id, user_id, file_id, storage_key, bucket, position, width, height, content_type, size_bytes, created_at, updated_at)
			VALUES (?, ?, ?, ?, 'test', ?, 800, 1000, 'image/jpeg', 1000, now(), now())`, ids.New(), m.UserID, ids.New(), "photos/"+m.UserID+"/"+fmt.Sprint(pos)+".jpg", pos)
	}
	body := jpegBytes(t, 400, 500)
	if r := h.uploadPhoto(t, m.Access, body, 400, 500, 8); r.Status != 200 {
		t.Fatalf("9th photo: %d %s", r.Status, r.Body)
	}
	if r := h.uploadPhoto(t, m.Access, body, 400, 500, 9); r.Status < 400 || r.Problem(t).Code != "PHOTOS_MAX" {
		t.Fatalf("10th photo: %d %s", r.Status, r.Body)
	}

	// another member reads the gallery until a block, in either direction
	r := h.c.Get(t, "/v1/members/"+m.UserID+"/photos", viewer.Access)
	if r.Status != 200 || len(r.Map(t)["data"].([]any)) != 9 {
		t.Fatalf("memberPhotos: %d %s", r.Status, r.Body)
	}
	if r := h.c.Post(t, "/v1/safety/blocks", m.Access, map[string]any{"userId": viewer.UserID}); r.Status != 200 {
		t.Fatalf("block: %d %s", r.Status, r.Body)
	}
	if r := h.c.Get(t, "/v1/members/"+m.UserID+"/photos", viewer.Access); r.Status != 404 {
		t.Fatalf("memberPhotos of a blocker: %d %s", r.Status, r.Body)
	}
	mustExec(t, h, `UPDATE users SET status='SUSPENDED' WHERE id=?`, viewer.UserID)
	third := h.activeMember(t, "Galthird", "")
	if r := h.c.Get(t, "/v1/members/"+viewer.UserID+"/photos", third.Access); r.Status != 404 {
		t.Fatalf("memberPhotos of a suspended member: %d %s", r.Status, r.Body)
	}
}

// ---- block / report (SAF) ----

func TestBlockAndReport(t *testing.T) {
	h := start(t)
	a := h.activeMember(t, "Sfa", "")
	b := h.activeMember(t, "Sfb", "")

	if r := h.c.Post(t, "/v1/safety/blocks", a.Access, map[string]any{"userId": a.UserID}); r.Status < 400 {
		t.Fatalf("blocking oneself: %d", r.Status)
	}
	for range 2 { // blocking twice is fine
		if r := h.c.Post(t, "/v1/safety/blocks", a.Access, map[string]any{"userId": b.UserID}); r.Status != 200 {
			t.Fatalf("block: %d %s", r.Status, r.Body)
		}
	}
	if n := h.count(t, `SELECT count(*) FROM blocks WHERE blocker_id = ? AND blocked_id = ?`, a.UserID, b.UserID); n != 1 {
		t.Fatalf("%d block rows", n)
	}

	r := h.c.Post(t, "/v1/safety/reports", a.Access, map[string]any{"userId": b.UserID, "reason": "SPAM_SCAM", "context": "PROFILE", "details": "sells things"})
	if r.Status != 200 {
		t.Fatalf("report: %d %s", r.Status, r.Body)
	}
	if n := h.count(t, `SELECT count(*) FROM reports WHERE reporter_id = ? AND reported_id = ?`, a.UserID, b.UserID); n != 1 {
		t.Fatalf("%d report rows", n)
	}
	if r := h.c.Post(t, "/v1/safety/reports", a.Access, map[string]any{"userId": b.UserID, "reason": "NOPE", "context": "PROFILE"}); r.Status < 400 {
		t.Fatalf("an unknown reason: %d", r.Status)
	}
	if r := h.c.Post(t, "/v1/safety/reports", "", map[string]any{"userId": b.UserID, "reason": "SPAM_SCAM", "context": "PROFILE"}); r.Status != 401 {
		t.Fatalf("anonymous: %d", r.Status)
	}
}

// ---- store purchases (SUB-7, SUB-48) ----

// fakeAppStore answers VerifyTransaction with a fixed transaction whose signed payload is its id.
type fakeAppStore struct {
	storeverify.AppStore
	txs map[string]storeverify.AppTransaction
}

func (f fakeAppStore) VerifyTransaction(_ context.Context, signed string) (storeverify.AppTransaction, error) {
	t, ok := f.txs[signed]
	if !ok {
		return storeverify.AppTransaction{}, storeverify.ErrInvalid
	}
	return t, nil
}

func (f fakeAppStore) CurrentState(_ context.Context, t storeverify.AppTransaction, _ string) (storeverify.Subscription, error) {
	now := time.Now()
	return storeverify.Subscription{
		ProductID: t.ProductID, OriginalTransactionID: t.OriginalTransactionID, TransactionID: t.TransactionID,
		Environment: enum.StoreEnvironmentSandbox, AccountToken: t.AppAccountToken, PurchasedAt: now.Add(-time.Hour),
		ExpiresAt: now.Add(30 * 24 * time.Hour), AutoRenew: true, Status: enum.StoreTransactionStatusActive,
	}, nil
}

func TestStoreVerifyGrantsPremium(t *testing.T) {
	product := model.SubscriptionProducts[0].ID
	fake := fakeAppStore{txs: map[string]storeverify.AppTransaction{}}
	h := startWith(t, func(rt *Runtime) { rt.Deps.Stores.AppStore = fake })
	m := h.activeMember(t, "Sub", "")
	other := h.activeMember(t, "Subother", "")

	if r := h.c.Get(t, "/v1/subscriptions/products", m.Access); r.Status != 200 || len(r.Map(t)["products"].([]any)) != len(model.SubscriptionProducts) {
		t.Fatalf("products: %d %s", r.Status, r.Body)
	}
	if r := h.c.Get(t, "/v1/subscriptions/me", m.Access); r.Status != 200 || r.Map(t)["subscription"].(map[string]any)["plan"] != "FREE" {
		t.Fatalf("free plan: %d %s", r.Status, r.Body)
	}

	tx := func(id, owner, prod string) {
		fake.txs[id] = storeverify.AppTransaction{TransactionID: id, OriginalTransactionID: "orig-" + id, ProductID: prod, AppAccountToken: owner, Environment: enum.StoreEnvironmentSandbox}
	}
	// forged, another member's, unknown product: nothing granted
	tx("others", other.UserID, product)
	tx("unknown", m.UserID, "bp_unknown_product")
	for name, signed := range map[string]string{"forged": "garbage", "another member's": "others", "unknown product": "unknown"} {
		if r := h.c.Post(t, "/v1/subscriptions/app-store/purchases", m.Access, map[string]any{"signedTransaction": signed}); r.Status < 400 {
			t.Fatalf("%s purchase accepted: %d %s", name, r.Status, r.Body)
		}
	}
	if r := h.c.Get(t, "/v1/subscriptions/me", m.Access); r.Map(t)["subscription"].(map[string]any)["plan"] != "FREE" {
		t.Fatalf("a refused purchase granted a plan: %s", r.Body)
	}

	tx("mine-"+ids.New()[20:32], m.UserID, product)
	var signed string
	for k := range fake.txs {
		if strings.HasPrefix(k, "mine-") {
			signed = k
		}
	}
	r := h.c.Post(t, "/v1/subscriptions/app-store/purchases", m.Access, map[string]any{"signedTransaction": signed})
	if r.Status != 200 || r.Map(t)["subscription"].(map[string]any)["plan"] != "PREMIUM" {
		t.Fatalf("verify: %d %s", r.Status, r.Body)
	}
	// the same purchase again is idempotent
	if r := h.c.Post(t, "/v1/subscriptions/app-store/purchases", m.Access, map[string]any{"signedTransaction": signed}); r.Status != 200 {
		t.Fatalf("verify again: %d %s", r.Status, r.Body)
	}
	if r := h.c.Get(t, "/v1/subscriptions/me", m.Access); r.Map(t)["subscription"].(map[string]any)["plan"] != "PREMIUM" {
		t.Fatalf("plan: %s", r.Body)
	}
	if n := h.count(t, `SELECT count(*) FROM store_transactions WHERE user_id = ?`, m.UserID); n != 1 {
		t.Fatalf("%d subscription rows", n)
	}
	if r := h.c.Post(t, "/v1/subscriptions/restore", m.Access, map[string]any{"store": "APP_STORE", "signedTransactions": []string{signed}}); r.Status != 200 {
		t.Fatalf("restore: %d %s", r.Status, r.Body)
	}
}

// ---- admin sign-in and audit ----

func TestAdminAuditRecordsModeration(t *testing.T) {
	h := start(t)
	adm := h.adminSession(t, "admin")
	m := h.activeMember(t, "Aud", "")
	h.banMember(t, adm, m.UserID, "audit run")
	if n := h.count(t, `SELECT count(*) FROM admin_audit_events WHERE action = 'user.ban' AND entity_id = ?`, m.UserID); n != 1 {
		t.Fatalf("%d audit rows for the ban", n)
	}
	r := h.c.Get(t, "/v1/admin/audit-log?action=user.ban", adm.Access)
	if r.Status != 200 || len(r.Map(t)["data"].([]any)) == 0 {
		t.Fatalf("audit log of the ban: %d %s", r.Status, r.Body)
	}
	if r := h.c.Get(t, "/v1/admin/audit-log", m.Access); r.Status != 401 {
		t.Fatalf("a member read the admin audit log: %d", r.Status)
	}
}
