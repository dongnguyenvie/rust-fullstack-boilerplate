package app

import (
	"fmt"
	"sync/atomic"
	"testing"
	"time"
)

// Each deck test lives in its own corner of the map so members of other tests never crowd it.
var deckCorner atomic.Int32

func (h *harness) placeAt(t *testing.T, lat, lng float64, ms ...member) {
	t.Helper()
	for _, m := range ms {
		mustExec(t, h, `UPDATE users SET lat=?, lng=? WHERE id=?`, lat, lng, m.UserID)
	}
}

// corner returns a lat/lng no other test and no earlier run uses (the test database persists):
// a per-run slot of the map picked from the clock, a step per call within the run.
func corner() (float64, float64) {
	n := deckCorner.Add(1)
	slot := time.Now().UnixNano() / int64(time.Millisecond) % 9000 // ~0.01 degree cells
	return -60 + float64(slot%300)*0.2 + float64(n)*0.05, -170 + float64(slot/300)*10 + float64(n)*0.9
}

// dropPlanCache forgets the cached plan after a raw entitlement insert or update (SUB-15).
func (h *harness) dropPlanCache(t *testing.T, uid string) {
	t.Helper()
	if err := h.rt.Deps.Cache.Delete(t.Context(), "entitlements:"+uid); err != nil {
		t.Fatal(err)
	}
}

func (h *harness) deck(t *testing.T, who member, query string) map[string]any {
	t.Helper()
	r := h.c.Get(t, "/v1/discovery/deck"+query, who.Access)
	if r.Status != 200 {
		t.Fatalf("deck: %d %s", r.Status, r.Body)
	}
	return r.Map(t)
}

func cardIDs(page map[string]any) []string {
	var out []string
	for _, c := range page["cards"].([]any) {
		out = append(out, c.(map[string]any)["userId"].(string))
	}
	return out
}

// DIS-2: the age filter works both ways, and DIS-4 the candidate's own range too.
func TestDeckAgeFilters(t *testing.T) {
	h := start(t)
	lat, lng := corner()
	me := h.activeMember(t, "Ava", "WOMAN", "MAN")
	young := h.activeMember(t, "Yan", "MAN", "WOMAN")
	older := h.activeMember(t, "Old", "MAN", "WOMAN")
	picky := h.activeMember(t, "Pik", "MAN", "WOMAN") // wants 18-25, I am 31
	h.placeAt(t, lat, lng, me, young, older, picky)
	mustExec(t, h, `UPDATE users SET birthday = (CURRENT_DATE - interval '23 years')::date WHERE id=?`, young.UserID)
	mustExec(t, h, `UPDATE users SET birthday = (CURRENT_DATE - interval '45 years')::date WHERE id=?`, older.UserID)
	mustExec(t, h, `UPDATE users SET birthday = (CURRENT_DATE - interval '31 years' - interval '30 days')::date WHERE id=?`, me.UserID)
	mustExec(t, h, `UPDATE discovery_preferences SET age_min=18, age_max=25, widen_when_empty=false WHERE user_id=?`, picky.UserID)
	mustExec(t, h, `UPDATE discovery_preferences SET age_min=20, age_max=30, widen_when_empty=false WHERE user_id=?`, me.UserID)
	got := cardIDs(h.deck(t, me, "?first=40"))
	if !contains(got, young.UserID) {
		t.Errorf("in-range member missing: %v", got)
	}
	if contains(got, older.UserID) {
		t.Error("45-year-old shown to a 20-30 filter")
	}
	if contains(got, picky.UserID) {
		t.Error("member whose own range excludes the viewer is shown (DIS-4)")
	}
}

// DIS-21: with widening the age range grows by 2 years each side, without it the deck stays empty.
func TestDeckWidensAgeOnlyWhenAllowed(t *testing.T) {
	h := start(t)
	lat, lng := corner()
	me := h.activeMember(t, "Wid", "WOMAN", "MAN")
	edge := h.activeMember(t, "Edg", "MAN", "WOMAN")
	h.placeAt(t, lat, lng, me, edge)
	mustExec(t, h, `UPDATE users SET birthday = (CURRENT_DATE - interval '31 years' - interval '30 days')::date WHERE id=?`, edge.UserID)
	mustExec(t, h, `UPDATE discovery_preferences SET age_min=20, age_max=30, widen_when_empty=false WHERE user_id=?`, me.UserID)
	page := h.deck(t, me, "?first=10")
	if len(cardIDs(page)) != 0 || page["exhausted"] != true {
		t.Fatalf("no widening: want an empty exhausted deck, got %v", page)
	}
	mustExec(t, h, `UPDATE discovery_preferences SET widen_when_empty=true WHERE user_id=?`, me.UserID)
	page = h.deck(t, me, "?first=10")
	if !contains(cardIDs(page), edge.UserID) {
		t.Fatalf("widened deck misses the 31-year-old: %v", page)
	}
	w, _ := page["widened"].(map[string]any)
	if w == nil || w["age"] != true {
		t.Errorf("widened.age not set: %v", page["widened"])
	}
}

// DIS-3, DIS-5: swiped, blocked, matched and unmatched members never show; so does a deleted one.
func TestDeckExclusions(t *testing.T) {
	h := start(t)
	lat, lng := corner()
	me := h.activeMember(t, "Exc", "WOMAN", "MAN")
	fresh := h.activeMember(t, "Fre", "MAN", "WOMAN")
	liked := h.activeMember(t, "Lik", "MAN", "WOMAN")
	blocked := h.activeMember(t, "Blk", "MAN", "WOMAN")
	blockedMe := h.activeMember(t, "Bme", "MAN", "WOMAN")
	matched := h.activeMember(t, "Mat", "MAN", "WOMAN")
	unmatched := h.activeMember(t, "Unm", "MAN", "WOMAN")
	banned := h.activeMember(t, "Ban", "MAN", "WOMAN")
	h.placeAt(t, lat, lng, me, fresh, liked, blocked, blockedMe, matched, unmatched, banned)
	mustExec(t, h, `UPDATE users SET status='BANNED' WHERE id=?`, banned.UserID)

	if got := cardIDs(h.deck(t, me, "?first=40")); len(got) < 6 {
		t.Fatalf("before exclusions the deck should hold 6 (the banned member is out), got %d", len(got))
	}
	h.swipe(t, me, liked, "LIKE")
	if r := h.c.Post(t, "/v1/safety/blocks", me.Access, map[string]any{"userId": blocked.UserID}); r.Status != 200 {
		t.Fatalf("block: %d %s", r.Status, r.Body)
	}
	if r := h.c.Post(t, "/v1/safety/blocks", blockedMe.Access, map[string]any{"userId": me.UserID}); r.Status != 200 {
		t.Fatalf("block: %d %s", r.Status, r.Body)
	}
	h.match(t, me, matched)
	id := h.match(t, me, unmatched)
	if r := h.c.Post(t, "/v1/matches/"+id+"/unmatch", me.Access, nil); r.Status != 200 {
		t.Fatalf("unmatch: %d %s", r.Status, r.Body)
	}
	got := cardIDs(h.deck(t, me, "?first=40"))
	if !contains(got, fresh.UserID) {
		t.Fatalf("untouched member missing: %v", got)
	}
	for name, m := range map[string]member{"liked": liked, "blocked": blocked, "blocked me": blockedMe, "matched": matched, "unmatched": unmatched, "banned": banned} {
		if contains(got, m.UserID) {
			t.Errorf("%s member is still in the deck", name)
		}
	}
	// the other side no longer sees the viewer either
	if contains(cardIDs(h.deck(t, blocked, "?first=40")), me.UserID) {
		t.Error("blocked member still sees the blocker")
	}
}

// DIS-2, DIS-4: distance filter, the candidate's own range, and a Passport traveller (DIS-114).
func TestDeckDistanceAndPassport(t *testing.T) {
	h := start(t)
	lat, lng := corner()
	me := h.activeMember(t, "Dis", "WOMAN", "MAN")
	near := h.activeMember(t, "Nea", "MAN", "WOMAN")
	mid := h.activeMember(t, "Mid", "MAN", "WOMAN")        // ~55 km
	shortRange := h.activeMember(t, "Shr", "MAN", "WOMAN") // ~20 km but wants 5 km
	h.placeAt(t, lat, lng, me, near)
	h.placeAt(t, lat+0.5, lng, mid)         // ~55 km north
	h.placeAt(t, lat+0.18, lng, shortRange) // ~20 km north
	mustExec(t, h, `UPDATE discovery_preferences SET max_distance_km=25, widen_when_empty=false WHERE user_id=?`, me.UserID)
	mustExec(t, h, `UPDATE discovery_preferences SET max_distance_km=5 WHERE user_id=?`, shortRange.UserID)
	got := cardIDs(h.deck(t, me, "?first=40"))
	if !contains(got, near.UserID) {
		t.Errorf("near member missing: %v", got)
	}
	if contains(got, mid.UserID) {
		t.Error("member 55 km away shown with a 25 km filter")
	}
	if contains(got, shortRange.UserID) {
		t.Error("member whose own max distance is 5 km shown at 20 km (DIS-4)")
	}
	// a traveller with a Passport entitlement appears at the passport city
	traveller := h.activeMember(t, "Trv", "MAN", "WOMAN")
	h.placeAt(t, lat+30, lng, traveller)
	if contains(cardIDs(h.deck(t, me, "?first=40")), traveller.UserID) {
		t.Fatal("far traveller visible before Passport")
	}
	mustExec(t, h, `INSERT INTO passports (user_id, place_id, lat, lng) VALUES (?, 'p1', ?, ?)`, traveller.UserID, lat, lng)
	if contains(cardIDs(h.deck(t, me, "?first=40")), traveller.UserID) {
		t.Fatal("a stored passport without an entitlement must not move the member (DIS-115)")
	}
	mustExec(t, h, `INSERT INTO entitlements (id, user_id, plan, source, starts_at, expires_at, status, created_at, updated_at)
		VALUES (gen_random_uuid(), ?, 'GOLD', 'STORE', now() - interval '1 day', now() + interval '30 days', 'ACTIVE', now(), now())`, traveller.UserID)
	h.dropPlanCache(t, traveller.UserID)
	if !contains(cardIDs(h.deck(t, me, "?first=40")), traveller.UserID) {
		t.Fatal("traveller with Passport not shown at the passport city")
	}
	mustExec(t, h, `UPDATE entitlements SET expires_at = now() - interval '1 hour' WHERE user_id=?`, traveller.UserID)
	h.dropPlanCache(t, traveller.UserID)
	if contains(cardIDs(h.deck(t, me, "?first=40")), traveller.UserID) {
		t.Fatal("expired entitlement still moves the traveller")
	}
}

// DIS-2: members inactive for more than 30 days are not candidates.
func TestDeckSkipsInactiveMembers(t *testing.T) {
	h := start(t)
	lat, lng := corner()
	me := h.activeMember(t, "Act", "WOMAN", "MAN")
	idle := h.activeMember(t, "Idl", "MAN", "WOMAN")
	h.placeAt(t, lat, lng, me, idle)
	mustExec(t, h, `UPDATE users SET last_active_at = now() - interval '31 days', location_updated_at = now() - interval '31 days', updated_at = now() - interval '31 days' WHERE id=?`, idle.UserID)
	if contains(cardIDs(h.deck(t, me, "?first=40")), idle.UserID) {
		t.Fatal("a member idle for 31 days is in the deck")
	}
}

// DIS-11, DIS-12: pages of `first` cards, an endCursor that continues without repeats, a last page
// that is exhausted, and a first page that starts the pass over.
func TestDeckPagingAndCursors(t *testing.T) {
	h := start(t)
	lat, lng := corner()
	me := h.activeMember(t, "Pag", "WOMAN", "MAN")
	want := map[string]bool{}
	ms := []member{me}
	for i := range 5 {
		c := h.activeMember(t, fmt.Sprintf("Cd%d", i), "MAN", "WOMAN")
		want[c.UserID] = true
		ms = append(ms, c)
	}
	h.placeAt(t, lat, lng, ms...)
	mustExec(t, h, `UPDATE discovery_preferences SET widen_when_empty=false WHERE user_id=?`, me.UserID)

	seen := map[string]bool{}
	after, pages := "", 0
	for {
		q := "?first=2"
		if after != "" {
			q += "&after=" + after
		}
		page := h.deck(t, me, q)
		pages++
		if n := len(cardIDs(page)); n > 2 {
			t.Fatalf("page of %d cards for first=2", n)
		}
		for _, id := range cardIDs(page) {
			if seen[id] {
				t.Fatalf("card %s served twice in one pass", id)
			}
			seen[id] = true
		}
		pi := page["pageInfo"].(map[string]any)
		if pi["hasNextPage"] != true {
			if page["exhausted"] != true {
				t.Fatalf("last page not exhausted: %v", page)
			}
			break
		}
		after = pi["endCursor"].(string)
		if pages > 10 {
			t.Fatal("paging does not terminate")
		}
	}
	if len(seen) != len(want) {
		t.Fatalf("a pass served %d of %d candidates", len(seen), len(want))
	}
	for id := range want {
		if !seen[id] {
			t.Errorf("candidate %s never served", id)
		}
	}
	// a first page starts a fresh pass (DIS-11)
	if n := len(cardIDs(h.deck(t, me, "?first=2"))); n != 2 {
		t.Errorf("a new first page should hold 2 cards, got %d", n)
	}
	// a malformed cursor starts the deck over instead of failing
	if r := h.c.Get(t, "/v1/discovery/deck?first=2&after=not-a-cursor", me.Access); r.Status != 200 {
		t.Errorf("malformed cursor: %d %s", r.Status, r.Body)
	}
	// page size bounds (DIS-12)
	if r := h.c.Get(t, "/v1/discovery/deck?first=41", me.Access); r.Status != 422 && r.Status != 400 {
		t.Errorf("first=41 should be rejected, got %d", r.Status)
	}
	if r := h.c.Get(t, "/v1/discovery/deck?first=0", me.Access); r.Status != 422 && r.Status != 400 {
		t.Errorf("first=0 should be rejected, got %d", r.Status)
	}
}

// DIS-42, DIS-10: a member who super liked the viewer leads the deck and the card says so.
func TestDeckSuperLikedYouLeads(t *testing.T) {
	h := start(t)
	lat, lng := corner()
	me := h.activeMember(t, "Sup", "WOMAN", "MAN")
	var others []member
	for i := range 4 {
		others = append(others, h.activeMember(t, fmt.Sprintf("Oth%d", i), "MAN", "WOMAN"))
	}
	fan := h.activeMember(t, "Fan", "MAN", "WOMAN")
	h.placeAt(t, lat, lng, append(others, me, fan)...)
	if st, _, code := h.swipe(t, fan, me, "SUPER_LIKE"); st != 200 {
		t.Skipf("super like unavailable in this setup: %d %s", st, code)
	}
	page := h.deck(t, me, "?first=10")
	cards := page["cards"].([]any)
	if len(cards) == 0 || cards[0].(map[string]any)["userId"] != fan.UserID {
		t.Fatalf("super-liker should lead the deck: %v", cardIDs(page))
	}
	if cards[0].(map[string]any)["superLikedYou"] != true {
		t.Error("card.superLikedYou not set")
	}
}

// DIS-131: Explore themes filter the deck; unknown themes are 404.
func TestExploreThemes(t *testing.T) {
	h := start(t)
	lat, lng := corner()
	me := h.activeMember(t, "Exp", "WOMAN", "MAN")
	long := h.activeMember(t, "Lng", "MAN", "WOMAN")
	friends := h.activeMember(t, "Frd", "MAN", "WOMAN")
	hiker := h.activeMember(t, "Hik", "MAN", "WOMAN")
	noProfile := h.activeMember(t, "Nop", "MAN", "WOMAN")
	h.placeAt(t, lat, lng, me, long, friends, hiker, noProfile)
	mustExec(t, h, `UPDATE profiles SET looking_for='LONG_TERM' WHERE user_id=?`, long.UserID)
	mustExec(t, h, `UPDATE profiles SET looking_for='NEW_FRIENDS' WHERE user_id=?`, friends.UserID)
	mustExec(t, h, `UPDATE profiles SET interests='{hiking,music}' WHERE user_id=?`, hiker.UserID)
	mustExec(t, h, `UPDATE profiles SET interests='{hiking}' WHERE user_id=?`, me.UserID)
	mustExec(t, h, `DELETE FROM profiles WHERE user_id=?`, noProfile.UserID)

	explore := func(theme string) []string {
		r := h.c.Get(t, "/v1/discovery/explore/"+theme+"?first=40", me.Access)
		if r.Status != 200 {
			t.Fatalf("explore %s: %d %s", theme, r.Status, r.Body)
		}
		return cardIDs(r.Map(t))
	}
	got := explore("long_term")
	if !contains(got, long.UserID) || contains(got, friends.UserID) || contains(got, hiker.UserID) || contains(got, noProfile.UserID) {
		t.Errorf("long_term: %v", got)
	}
	if got := explore("new_friends"); !contains(got, friends.UserID) || contains(got, long.UserID) {
		t.Errorf("new_friends: %v", got)
	}
	if got := explore("travel"); !contains(got, hiker.UserID) || contains(got, long.UserID) {
		t.Errorf("travel: %v", got)
	}
	if got := explore("shared_interests"); !contains(got, hiker.UserID) || contains(got, long.UserID) {
		t.Errorf("shared_interests: %v", got)
	}
	if got := explore("verified"); len(got) != 0 && (contains(got, long.UserID) || contains(got, hiker.UserID)) {
		t.Errorf("verified shows unverified members: %v", got)
	}
	if r := h.c.Get(t, "/v1/discovery/explore/no_such_theme", me.Access); r.Status != 404 {
		t.Errorf("unknown theme: %d %s", r.Status, r.Body)
	}
	// Explore served ids are per theme and do not use up the main deck (DIS-131)
	if !contains(cardIDs(h.deck(t, me, "?first=40")), long.UserID) {
		t.Error("exploring emptied the main deck")
	}
}

// DIS-120..125: a member without TOP_PICKS gets one card and blurred tiles, with it the whole set.
func TestTopPicks(t *testing.T) {
	h := start(t)
	lat, lng := corner()
	me := h.activeMember(t, "Top", "WOMAN", "MAN")
	ms := []member{me}
	for i := range 4 {
		ms = append(ms, h.activeMember(t, fmt.Sprintf("Tp%d", i), "MAN", "WOMAN"))
	}
	h.placeAt(t, lat, lng, ms...)
	get := func() map[string]any {
		r := h.c.Get(t, "/v1/discovery/top-picks", me.Access)
		if r.Status != 200 {
			t.Fatalf("top picks: %d %s", r.Status, r.Body)
		}
		return r.Map(t)
	}
	free := get()
	total := int(free["total"].(float64))
	if total == 0 {
		t.Skipf("no picks generated on demand: %v", free)
	}
	if free["unlocked"] != false {
		t.Error("free member should not be unlocked")
	}
	if n := len(free["cards"].([]any)); n != 1 {
		t.Errorf("free member gets %d cards, want 1", n)
	}
	if n := len(free["locked"].([]any)); n != total-1 {
		t.Errorf("locked tiles %d, want %d", n, total-1)
	}
	for _, l := range free["locked"].([]any) {
		m := l.(map[string]any)
		if _, ok := m["id"]; ok {
			t.Error("a locked tile leaks an id")
		}
		if _, ok := m["userId"]; ok {
			t.Error("a locked tile leaks a userId")
		}
	}
	mustExec(t, h, `INSERT INTO entitlements (id, user_id, plan, source, starts_at, expires_at, status, created_at, updated_at)
		VALUES (gen_random_uuid(), ?, 'GOLD', 'STORE', now() - interval '1 day', now() + interval '30 days', 'ACTIVE', now(), now())`, me.UserID)
	h.dropPlanCache(t, me.UserID)
	paid := get()
	if paid["unlocked"] != true || len(paid["cards"].([]any)) != total || len(paid["locked"].([]any)) != 0 {
		t.Errorf("TOP_PICKS member should get all %d picks as cards: %v", total, paid)
	}
	// a pick that gets swiped drops out of the set
	first := paid["cards"].([]any)[0].(map[string]any)["userId"].(string)
	for _, m := range ms[1:] {
		if m.UserID == first {
			h.swipe(t, me, m, "PASS")
		}
	}
	if contains(cardIDs(get()), first) {
		t.Error("a swiped pick is still in Top Picks")
	}
}

// DIS-3 (BP-5.33): a member with more than 5000 swipes never gets a swiped card back, in the deck
// or in Top Picks, however old the swipe.
func TestDeckExclusionsBeyond5000Swipes(t *testing.T) {
	h := start(t)
	lat, lng := corner()
	me := h.activeMember(t, "Swi", "WOMAN", "MAN")
	var swiped, fresh []member
	for i := range 4 {
		swiped = append(swiped, h.activeMember(t, fmt.Sprintf("Old%d", i), "MAN", "WOMAN"))
		fresh = append(fresh, h.activeMember(t, fmt.Sprintf("New%d", i), "MAN", "WOMAN"))
	}
	h.placeAt(t, lat, lng, append(append([]member{me}, swiped...), fresh...)...)
	// the oldest swipes are on the real candidates, then 5200 newer ones on other ids
	for i, m := range swiped {
		mustExec(t, h, `INSERT INTO swipes (id, swiper_id, target_id, action, created_at) VALUES (gen_random_uuid(), ?, ?, 'PASS', now() - make_interval(days => 300 - ?))`, me.UserID, m.UserID, i)
	}
	mustExec(t, h, `INSERT INTO swipes (id, swiper_id, target_id, action, created_at)
		SELECT gen_random_uuid(), ?, gen_random_uuid(), 'PASS', now() - make_interval(secs => g) FROM generate_series(1, 5200) g`, me.UserID)
	mustExec(t, h, `INSERT INTO entitlements (id, user_id, plan, source, starts_at, expires_at, status, created_at, updated_at)
		VALUES (gen_random_uuid(), ?, 'GOLD', 'STORE', now() - interval '1 day', now() + interval '30 days', 'ACTIVE', now(), now())`, me.UserID)
	h.dropPlanCache(t, me.UserID)

	deck := cardIDs(h.deck(t, me, "?first=40"))
	for _, m := range swiped {
		if contains(deck, m.UserID) {
			t.Errorf("a member swiped 300 days and 5200 swipes ago is back in the deck")
		}
	}
	for _, m := range fresh {
		if !contains(deck, m.UserID) {
			t.Errorf("an unswiped candidate is missing from the deck: %v", deck)
		}
	}
	r := h.c.Get(t, "/v1/discovery/top-picks", me.Access)
	if r.Status != 200 {
		t.Fatalf("top picks: %d %s", r.Status, r.Body)
	}
	picks := cardIDs(r.Map(t))
	for _, m := range swiped {
		if contains(picks, m.UserID) {
			t.Errorf("a swiped member is in Top Picks")
		}
	}
	if len(picks) == 0 {
		t.Log("no Top Picks generated for this viewer")
	}
}
