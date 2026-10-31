package biz_test

import (
	"context"
	"errors"
	"fmt"
	"io"
	"log/slog"
	"sync"
	"testing"
	"time"

	"api/common/apperror"
	"api/common/clock"
	eventsmem "api/component/events/memory"
	"api/internal/enum"
	discoveryport "api/module/discovery/port"
	profilesport "api/module/profiles/port"
	"api/module/swipes/biz"
	"api/module/swipes/model"
	"api/module/swipes/port"
	usersport "api/module/users/port"
)

// ---- fakes ----

type fakeStore struct {
	mu      sync.Mutex
	lockMu  map[string]*sync.Mutex
	swipes  []*model.Swipe
	rewinds []time.Time
	nextID  int
}

func newStore() *fakeStore {
	return &fakeStore{lockMu: map[string]*sync.Mutex{}}
}

func (f *fakeStore) FindSwipe(_ context.Context, s, t string) (*model.Swipe, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	for _, x := range f.swipes {
		if x.SwiperID == s && x.TargetID == t {
			c := *x
			return &c, nil
		}
	}
	return nil, nil
}

func (f *fakeStore) LikedBy(_ context.Context, s, t string) (bool, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	for _, x := range f.swipes {
		if x.SwiperID == s && x.TargetID == t && x.Action != string(enum.SwipeActionPass) {
			return true, nil
		}
	}
	return false, nil
}

func (f *fakeStore) InSwiperLock(ctx context.Context, id string, fn func(context.Context) error) error {
	f.mu.Lock()
	l := f.lockMu[id]
	if l == nil {
		l = &sync.Mutex{}
		f.lockMu[id] = l
	}
	f.mu.Unlock()
	l.Lock()
	defer l.Unlock()
	return fn(ctx)
}

func (f *fakeStore) CreateSwipe(_ context.Context, s *model.Swipe) error {
	f.mu.Lock()
	defer f.mu.Unlock()
	for _, x := range f.swipes {
		if x.SwiperID == s.SwiperID && x.TargetID == s.TargetID {
			return biz.ErrSwipeExists
		}
	}
	f.nextID++
	s.ID = fmt.Sprintf("sw%d", f.nextID)
	c := *s
	f.swipes = append(f.swipes, &c)
	return nil
}

func (f *fakeStore) Sent(_ context.Context, id string, actions []string, since time.Time) (biz.Window, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	var w biz.Window
	for _, x := range f.swipes {
		if x.SwiperID != id || x.CreatedAt.Before(since) {
			continue
		}
		for _, a := range actions {
			if a == x.Action {
				w.Used++
				t := x.CreatedAt
				if w.Oldest == nil || t.Before(*w.Oldest) {
					w.Oldest = &t
				}
			}
		}
	}
	return w, nil
}

func (f *fakeStore) PlanSuperLikes(_ context.Context, id string, since time.Time) (int, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	n := 0
	for _, x := range f.swipes {
		if x.SwiperID == id && x.Action == string(enum.SwipeActionSuperLike) && !x.CreatedAt.Before(since) &&
			x.SuperLikeSource != nil && *x.SuperLikeSource == string(enum.SuperLikeSourcePlan) {
			n++
		}
	}
	return n, nil
}

func (f *fakeStore) LastSwipe(_ context.Context, id string) (*model.Swipe, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	var last *model.Swipe
	for _, x := range f.swipes {
		if x.SwiperID == id && (last == nil || !x.CreatedAt.Before(last.CreatedAt)) {
			c := *x
			last = &c
		}
	}
	return last, nil
}

func (f *fakeStore) LastRewindAt(context.Context, string) (*time.Time, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	if len(f.rewinds) == 0 {
		return nil, nil
	}
	t := f.rewinds[len(f.rewinds)-1]
	return &t, nil
}

func (f *fakeStore) Rewind(_ context.Context, s *model.Swipe, at time.Time) error {
	f.mu.Lock()
	defer f.mu.Unlock()
	for i, x := range f.swipes {
		if x.ID == s.ID {
			f.swipes = append(f.swipes[:i], f.swipes[i+1:]...)
			break
		}
	}
	f.rewinds = append(f.rewinds, at)
	return nil
}

func (f *fakeStore) SwipedAmong(context.Context, string, []string) ([]string, error) { return nil, nil }
func (f *fakeStore) UnswipedSenders(context.Context, string, []string) ([]string, error) {
	return nil, nil
}
func (f *fakeStore) SentLikes(context.Context, string, time.Time, int) ([]biz.SentLikeRow, error) {
	return nil, nil
}
func (f *fakeStore) Purge(context.Context, string) error { return nil }

// fakeMembers holds the swipers and targets with their approved photo counts.
type fakeMembers struct {
	rows   map[string]*usersport.SwipeMember
	photos map[string]int
}

func newMembers() *fakeMembers {
	return &fakeMembers{rows: map[string]*usersport.SwipeMember{}, photos: map[string]int{}}
}

func (f *fakeMembers) add(id string) {
	f.rows[id] = &usersport.SwipeMember{Status: enum.MemberStatusActive, HasLocation: true, Onboarded: true, TimeZone: "UTC"}
	f.photos[id] = discoveryport.MinApprovedPhotos
}

func (f *fakeMembers) Member(_ context.Context, id string) (*usersport.SwipeMember, error) {
	return f.rows[id], nil
}

func (f *fakeMembers) ActiveAmong(_ context.Context, ids []string) (map[string]bool, error) {
	out := map[string]bool{}
	for _, id := range ids {
		out[id] = f.rows[id] != nil && f.rows[id].Status == enum.MemberStatusActive
	}
	return out, nil
}

func (f *fakeMembers) DemoAmong(context.Context, []string) (map[string]bool, error) {
	return map[string]bool{}, nil
}

func (f *fakeMembers) ApprovedCounts(_ context.Context, ids []string) (map[string]int, error) {
	out := map[string]int{}
	for _, id := range ids {
		if n := f.photos[id]; n > 0 {
			out[id] = n
		}
	}
	return out, nil
}

type fakeMatches struct{}

func (fakeMatches) MatchedAmong(context.Context, string, []string) (map[string]bool, error) {
	return map[string]bool{}, nil
}

type fakeProfiles struct{}

func (fakeProfiles) PublicProfiles(_ context.Context, _ string, ids []string) (map[string]profilesport.PublicProfile, error) {
	out := map[string]profilesport.PublicProfile{}
	for _, id := range ids {
		out[id] = profilesport.PublicProfile{}
	}
	return out, nil
}

type fakeBlocks struct{ blocked map[string]bool }

func (b fakeBlocks) BlockedAmong(_ context.Context, _ string, ids []string) (map[string]bool, error) {
	out := map[string]bool{}
	for _, id := range ids {
		out[id] = b.blocked[id]
	}
	return out, nil
}

type fakeEnt struct {
	features map[enum.PaidFeature]bool
	quotas   map[enum.QuotaKind]*int
}

func (e *fakeEnt) Has(_ context.Context, _ string, f enum.PaidFeature) (bool, error) {
	return e.features[f], nil
}
func (e *fakeEnt) Quota(_ context.Context, _ string, k enum.QuotaKind) (*int, error) {
	return e.quotas[k], nil
}

type fakeBalances struct {
	mu       sync.Mutex
	n        int
	restored int
}

func (b *fakeBalances) Balance(context.Context, string, enum.ConsumableKind) (int, error) {
	b.mu.Lock()
	defer b.mu.Unlock()
	return b.n, nil
}
func (b *fakeBalances) Spend(context.Context, string, enum.ConsumableKind, string) (bool, error) {
	b.mu.Lock()
	defer b.mu.Unlock()
	if b.n == 0 {
		return false, nil
	}
	b.n--
	return true, nil
}
func (b *fakeBalances) Restore(context.Context, string, enum.ConsumableKind, string) error {
	b.mu.Lock()
	defer b.mu.Unlock()
	b.n++
	b.restored++
	return nil
}

type fakeGuard struct{ until *time.Time }

func (g fakeGuard) Consume(context.Context, string, time.Time) (*time.Time, error) {
	return g.until, nil
}

// fakeMatcher creates a match when the target already liked the swiper.
type fakeMatcher struct {
	store   *fakeStore
	mu      sync.Mutex
	matches map[string]*port.MatchRef
	after   int
}

func pair(a, b string) string {
	if a > b {
		a, b = b, a
	}
	return a + "|" + b
}

func (m *fakeMatcher) OnPositiveSwipe(ctx context.Context, s port.Swipe) (*port.MatchRef, error) {
	liked, _ := m.store.LikedBy(ctx, s.TargetID, s.SwiperID)
	if !liked {
		return nil, nil
	}
	m.mu.Lock()
	defer m.mu.Unlock()
	k := pair(s.SwiperID, s.TargetID)
	if r, ok := m.matches[k]; ok {
		return r, nil
	}
	r := &port.MatchRef{MatchID: "m-" + k, OtherUserID: s.TargetID, Created: true}
	m.matches[k] = r
	return r, nil
}

func (m *fakeMatcher) MatchBetween(_ context.Context, a, b string) (*port.MatchRef, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	if r, ok := m.matches[pair(a, b)]; ok {
		c := *r
		c.Created = false
		c.OtherUserID = b
		return &c, nil
	}
	return nil, nil
}

func (m *fakeMatcher) AfterCommit(context.Context, string, port.MatchRef) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	m.after++
	return nil
}

type rig struct {
	store   *fakeStore
	clk     *clock.Fixed
	ent     *fakeEnt
	bal     *fakeBalances
	matcher *fakeMatcher
	blocks  fakeBlocks
	guard   *fakeGuard
	members *fakeMembers
	swipes  *biz.Swipe
	rewinds *biz.Rewind
	limits  *biz.SwipeLimits
}

func intp(n int) *int { return &n }

func newRig(t *testing.T) *rig {
	t.Helper()
	st := newStore()
	r := &rig{
		store: st,
		clk:   clock.NewFixed(time.Date(2026, 10, 31, 12, 0, 0, 0, time.UTC)),
		ent: &fakeEnt{features: map[enum.PaidFeature]bool{}, quotas: map[enum.QuotaKind]*int{
			enum.QuotaKindLikes: intp(3), enum.QuotaKindSuperLikes: intp(1),
		}},
		bal:     &fakeBalances{},
		matcher: &fakeMatcher{store: st, matches: map[string]*port.MatchRef{}},
		blocks:  fakeBlocks{blocked: map[string]bool{}},
		guard:   &fakeGuard{},
		members: newMembers(),
	}
	d := biz.Deps{
		Clock: r.clk, Log: slog.New(slog.NewTextHandler(io.Discard, nil)), Events: eventsmem.New(nil),
		Profiles: fakeProfiles{}, Blocks: r.blocks, Entitlements: r.ent, Balances: r.bal, Guard: r.guard, Matcher: r.matcher,
		Members: r.members, DemoMembers: r.members, Photos: r.members, Matches: fakeMatches{},
	}
	r.limits = biz.NewSwipeLimits(st, d)
	r.swipes = biz.NewSwipe(st, d)
	r.rewinds = biz.NewRewind(st, d)
	for _, id := range []string{"me", "a", "b", "c", "d", "e"} {
		r.members.add(id)
	}
	return r
}

func code(err error) string {
	var ae *apperror.Error
	if errors.As(err, &ae) {
		return ae.Code
	}
	return ""
}

// ---- tests ----

func TestSwipeGuards(t *testing.T) {
	r := newRig(t)
	ctx := t.Context()
	r.members.rows["onb"] = &usersport.SwipeMember{Status: enum.MemberStatusOnboarding}
	r.members.rows["paused"] = &usersport.SwipeMember{Status: enum.MemberStatusPaused, HasLocation: true}
	r.members.rows["noloc"] = &usersport.SwipeMember{Status: enum.MemberStatusActive}
	cases := map[string]string{"onb": apperror.CodeOnboardingRequired, "paused": apperror.CodeProfilePaused, "noloc": apperror.CodeLocationRequired}
	for id, want := range cases {
		if _, err := r.swipes.Run(ctx, id, "a", enum.SwipeActionLike); code(err) != want {
			t.Errorf("%s: %v", id, err)
		}
	}
	// self, unknown, blocked, no photos, no location, not active: all NOT_FOUND
	r.members.rows["nophoto"] = &usersport.SwipeMember{Status: enum.MemberStatusActive, HasLocation: true, Onboarded: true}
	r.members.rows["gone"] = &usersport.SwipeMember{Status: enum.MemberStatusBanned, HasLocation: true, Onboarded: true}
	r.blocks.blocked["b"] = true
	for _, target := range []string{"me", "ghost", "b", "nophoto", "gone"} {
		if _, err := r.swipes.Run(ctx, "me", target, enum.SwipeActionLike); code(err) != apperror.CodeNotFound {
			t.Errorf("target %s: %v", target, err)
		}
	}
	// someone who already liked me is swipeable even without photos (DIS-26)
	_ = r.store.CreateSwipe(ctx, &model.Swipe{SwiperID: "nophoto", TargetID: "me", Action: "LIKE", CreatedAt: r.clk.Now()})
	res, err := r.swipes.Run(ctx, "me", "nophoto", enum.SwipeActionLike)
	if err != nil || res.Match == nil {
		t.Fatalf("liked-me target: %v %+v", err, res)
	}
}

func TestSwipeIdempotentAndConflict(t *testing.T) {
	r := newRig(t)
	ctx := t.Context()
	first, err := r.swipes.Run(ctx, "me", "a", enum.SwipeActionLike)
	if err != nil {
		t.Fatal(err)
	}
	again, err := r.swipes.Run(ctx, "me", "a", enum.SwipeActionLike)
	if err != nil || again.Swipe.ID != first.Swipe.ID {
		t.Fatalf("replay: %v %+v", err, again)
	}
	// replay uses no allowance
	if again.Limits.LikesRemaining == nil || *again.Limits.LikesRemaining != 2 {
		t.Fatalf("likes remaining %v", again.Limits.LikesRemaining)
	}
	_, err = r.swipes.Run(ctx, "me", "a", enum.SwipeActionPass)
	var ae *apperror.Error
	if !errors.As(err, &ae) || ae.Code != apperror.CodeAlreadySwiped || ae.Extra["action"] != "LIKE" {
		t.Fatalf("conflict: %v", err)
	}
}

func TestLikeAllowanceAndPassesFree(t *testing.T) {
	r := newRig(t)
	ctx := t.Context()
	for _, id := range []string{"a", "b", "c"} {
		if _, err := r.swipes.Run(ctx, "me", id, enum.SwipeActionLike); err != nil {
			t.Fatal(err)
		}
		r.clk.Advance(time.Minute)
	}
	// passes do not consume the allowance
	if _, err := r.swipes.Run(ctx, "me", "d", enum.SwipeActionPass); err != nil {
		t.Fatalf("pass over the limit: %v", err)
	}
	_, err := r.swipes.Run(ctx, "me", "e", enum.SwipeActionLike)
	var ae *apperror.Error
	if !errors.As(err, &ae) || ae.Code != apperror.CodeLikeLimitReached {
		t.Fatalf("limit: %v", err)
	}
	// resetsAt is the oldest like + 12 h
	want := time.Date(2026, 10, 31, 12, 0, 0, 0, time.UTC).Add(model.LikeWindow).Format(time.RFC3339)
	if ae.Extra["resetsAt"] != want {
		t.Fatalf("resetsAt %v want %s", ae.Extra["resetsAt"], want)
	}
	// 12 h after the first like one slot frees
	r.clk.Advance(model.LikeWindow - 3*time.Minute + time.Second)
	if _, err := r.swipes.Run(ctx, "me", "e", enum.SwipeActionLike); err != nil {
		t.Fatalf("after window: %v", err)
	}
	// unlimited plan (nil quota) never hits the limit
	r.ent.quotas[enum.QuotaKindLikes] = nil
	r.members.add("f")
	if _, err := r.swipes.Run(ctx, "me", "f", enum.SwipeActionLike); err != nil {
		t.Fatalf("unlimited: %v", err)
	}
}

func TestSuperLikeDailyThenPackThenLimit(t *testing.T) {
	r := newRig(t)
	ctx := t.Context()
	r.bal.n = 1
	for _, id := range []string{"a", "b"} { // plan allowance, then the pack
		if _, err := r.swipes.Run(ctx, "me", id, enum.SwipeActionSuperLike); err != nil {
			t.Fatalf("%s: %v", id, err)
		}
	}
	s, _ := r.store.FindSwipe(ctx, "me", "b")
	if s.SuperLikeSource == nil || *s.SuperLikeSource != "PACK" || r.bal.n != 0 {
		t.Fatalf("pack not used: %+v bal=%d", s.SuperLikeSource, r.bal.n)
	}
	_, err := r.swipes.Run(ctx, "me", "c", enum.SwipeActionSuperLike)
	var ae *apperror.Error
	if !errors.As(err, &ae) || ae.Code != apperror.CodeSuperLikeLimitReached {
		t.Fatalf("super limit: %v", err)
	}
	if ae.Extra["resetsAt"] != time.Date(2026, 11, 1, 0, 0, 0, 0, time.UTC).Format(time.RFC3339) {
		t.Fatalf("resetsAt %v", ae.Extra["resetsAt"])
	}
	// next local day the plan allowance is back
	r.clk.Advance(13 * time.Hour)
	if _, err := r.swipes.Run(ctx, "me", "c", enum.SwipeActionSuperLike); err != nil {
		t.Fatalf("next day: %v", err)
	}
}

func TestSuperLikeResetFollowsMemberTimeZone(t *testing.T) {
	r := newRig(t)
	ctx := t.Context()
	r.members.rows["me"].TimeZone = "Asia/Ho_Chi_Minh" // 12:00 UTC = 19:00 local
	l, err := r.limits.Run(ctx, "me")
	if err != nil {
		t.Fatal(err)
	}
	want := time.Date(2026, 10, 31, 17, 0, 0, 0, time.UTC) // local midnight of 1 Nov
	if !l.SuperLikesResetAt.Equal(want) {
		t.Fatalf("reset %v want %v", l.SuperLikesResetAt, want)
	}
}

func TestRateLimitedByGuard(t *testing.T) {
	r := newRig(t)
	until := r.clk.Now().Add(90 * time.Second)
	r.guard.until = &until
	_, err := r.swipes.Run(t.Context(), "me", "a", enum.SwipeActionPass)
	var ae *apperror.Error
	if !errors.As(err, &ae) || ae.Code != apperror.CodeRateLimited || ae.Extra["retryAfterSeconds"] != 90 {
		t.Fatalf("%v", err)
	}
}

func TestRewind(t *testing.T) {
	r := newRig(t)
	ctx := t.Context()
	if _, err := r.rewinds.Run(ctx, "me"); code(err) != apperror.CodeEntitlementRequired {
		t.Fatalf("free rewind: %v", err)
	}
	r.ent.features[enum.PaidFeatureRewind] = true
	if _, err := r.rewinds.Run(ctx, "me"); code(err) != apperror.CodeRewindNotAllowed {
		t.Fatalf("nothing to rewind: %v", err)
	}
	r.bal.n = 1
	r.clk.Advance(time.Second)
	for _, id := range []string{"a", "b"} {
		if _, err := r.swipes.Run(ctx, "me", id, enum.SwipeActionSuperLike); err != nil {
			t.Fatal(err)
		}
		r.clk.Advance(time.Second)
	}
	// b used the pack; rewinding it restores the balance and the card can be swiped again
	res, err := r.rewinds.Run(ctx, "me")
	if err != nil || res.Swipe.TargetID != "b" || r.bal.restored != 1 || r.bal.n != 1 {
		t.Fatalf("rewind: %v %+v bal=%d", err, res, r.bal.n)
	}
	// one level only: the swipe before it cannot be rewound
	r.clk.Advance(time.Second)
	if _, err := r.rewinds.Run(ctx, "me"); code(err) != apperror.CodeRewindNotAllowed {
		t.Fatalf("second rewind: %v", err)
	}
	if _, err := r.swipes.Run(ctx, "me", "b", enum.SwipeActionLike); err != nil {
		t.Fatalf("reswipe: %v", err)
	}
}

func TestRewindNeverUndoesAMatch(t *testing.T) {
	r := newRig(t)
	ctx := t.Context()
	r.ent.features[enum.PaidFeatureRewind] = true
	_, _ = r.swipes.Run(ctx, "a", "me", enum.SwipeActionLike)
	r.clk.Advance(time.Second)
	res, err := r.swipes.Run(ctx, "me", "a", enum.SwipeActionLike)
	if err != nil || res.Match == nil {
		t.Fatalf("match: %v %+v", err, res)
	}
	if res.Limits.CanRewind {
		t.Fatal("canRewind true for a swipe that matched")
	}
	if _, err := r.rewinds.Run(ctx, "me"); code(err) != apperror.CodeRewindNotAllowed {
		t.Fatalf("rewind of a match: %v", err)
	}
}

func TestMutualLikeMatchesExactlyOnceUnderConcurrency(t *testing.T) {
	r := newRig(t)
	ctx := t.Context()
	var wg sync.WaitGroup
	for range 20 {
		for _, p := range [][2]string{{"a", "b"}, {"b", "a"}} {
			wg.Add(1)
			go func() {
				defer wg.Done()
				_, _ = r.swipes.Run(ctx, p[0], p[1], enum.SwipeActionLike)
			}()
		}
	}
	wg.Wait()
	r.matcher.mu.Lock()
	defer r.matcher.mu.Unlock()
	if len(r.matcher.matches) != 1 || r.matcher.after != 1 {
		t.Fatalf("matches=%d announced=%d", len(r.matcher.matches), r.matcher.after)
	}
}

func TestPriorityStoredOnSwipe(t *testing.T) {
	r := newRig(t)
	r.ent.features[enum.PaidFeaturePriorityLikes] = true
	if _, err := r.swipes.Run(t.Context(), "me", "a", enum.SwipeActionLike); err != nil {
		t.Fatal(err)
	}
	s, _ := r.store.FindSwipe(t.Context(), "me", "a")
	if !s.IsPriority {
		t.Fatal("priority not stored")
	}
}
