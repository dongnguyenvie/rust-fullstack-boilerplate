package biz_test

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log/slog"
	"sort"
	"sync"
	"testing"
	"time"

	"api/common/apperror"
	"api/common/clock"
	"api/component/observability"
	"api/component/queue"
	"api/internal/enum"
	"api/module/matches/biz"
	"api/module/matches/model"
	photosport "api/module/photos/port"
	profilesport "api/module/profiles/port"
	swipesport "api/module/swipes/port"
)

// ---- fakes ----

type fakeStore struct {
	mu      sync.Mutex
	matches []*model.Match
	likes   map[string]bool // "swiper>target" -> super?
	super   map[string]bool
	msgs    map[string]bool
	n       int
	locks   map[string]*sync.Mutex
}

func newStore() *fakeStore {
	return &fakeStore{likes: map[string]bool{}, super: map[string]bool{}, msgs: map[string]bool{}, locks: map[string]*sync.Mutex{}}
}

func (f *fakeStore) like(a, b string, super bool) { f.likes[a+">"+b] = true; f.super[a+">"+b] = super }

// LockPair serialises like the advisory lock; it is released with the "transaction" via release().
func (f *fakeStore) InTx(ctx context.Context, fn func(context.Context) error) error { return fn(ctx) }
func (f *fakeStore) LockPair(context.Context, string, string) error                 { return nil }

// Liked is the swipes provider (biz.Likes).
func (f *fakeStore) Liked(_ context.Context, s, t string) (bool, bool, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	return f.likes[s+">"+t], f.super[s+">"+t], nil
}

func (f *fakeStore) InsertMatch(_ context.Context, m model.Match) (*model.Match, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	for _, x := range f.matches {
		if x.UserLowID == m.UserLowID && x.UserHighID == m.UserHighID {
			return nil, nil
		}
	}
	f.n++
	m.ID = fmt.Sprintf("m%d", f.n)
	f.matches = append(f.matches, &m)
	c := m
	return &c, nil
}

func (f *fakeStore) find(pred func(*model.Match) bool) *model.Match {
	for _, x := range f.matches {
		if pred(x) {
			c := *x
			return &c
		}
	}
	return nil
}

func (f *fakeStore) FindPair(_ context.Context, l, h string) (*model.Match, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	return f.find(func(m *model.Match) bool { return m.UserLowID == l && m.UserHighID == h }), nil
}
func (f *fakeStore) Find(_ context.Context, id string) (*model.Match, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	return f.find(func(m *model.Match) bool { return m.ID == id }), nil
}
func (f *fakeStore) ActiveFor(_ context.Context, v, id string) (*model.Match, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	return f.find(func(m *model.Match) bool {
		return m.ID == id && m.UnmatchedAt == nil && (m.UserLowID == v || m.UserHighID == v)
	}), nil
}
func (f *fakeStore) Unseen(_ context.Context, v string, limit int) ([]model.Match, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	var out []model.Match
	for _, m := range f.matches {
		if m.UnmatchedAt == nil && (m.UserLowID == v || m.UserHighID == v) && m.IsNewFor(v) {
			out = append(out, *m)
		}
	}
	return out, nil
}
func (f *fakeStore) MarkSeen(_ context.Context, m model.Match, v string, now time.Time) error {
	f.mu.Lock()
	defer f.mu.Unlock()
	for _, x := range f.matches {
		if x.ID == m.ID {
			if x.UserLowID == v && x.SeenByLowAt == nil {
				x.SeenByLowAt = &now
			}
			if x.UserHighID == v && x.SeenByHighAt == nil {
				x.SeenByHighAt = &now
			}
		}
	}
	return nil
}
func (f *fakeStore) List(_ context.Context, v string, afterAt time.Time, afterID string, limit int) ([]model.Match, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	var out []model.Match
	for _, m := range f.matches {
		if m.UnmatchedAt != nil || (m.UserLowID != v && m.UserHighID != v) {
			continue
		}
		if !afterAt.IsZero() && (m.CreatedAt.After(afterAt) || (m.CreatedAt.Equal(afterAt) && m.ID >= afterID)) {
			continue
		}
		out = append(out, *m)
	}
	sort.Slice(out, func(i, j int) bool {
		if out[i].CreatedAt.Equal(out[j].CreatedAt) {
			return out[i].ID > out[j].ID
		}
		return out[i].CreatedAt.After(out[j].CreatedAt)
	})
	if len(out) > limit {
		out = out[:limit]
	}
	return out, nil
}
func (f *fakeStore) End(_ context.Context, id string, reason model.EndedReason, by *string, now time.Time, dueBy *time.Time) (bool, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	for _, m := range f.matches {
		if m.ID == id && m.UnmatchedAt == nil {
			if dueBy != nil && (m.ExpiresAt == nil || m.ExpiresAt.After(*dueBy)) {
				return false, nil
			}
			r := string(reason)
			m.UnmatchedAt, m.EndedReason, m.UnmatchedByID = &now, &r, by
			return true, nil
		}
	}
	return false, nil
}
func (f *fakeStore) ActiveOf(_ context.Context, u string) ([]model.Match, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	var out []model.Match
	for _, m := range f.matches {
		if m.UnmatchedAt == nil && (m.UserLowID == u || m.UserHighID == u) {
			out = append(out, *m)
		}
	}
	return out, nil
}
func (f *fakeStore) ActiveBetween(_ context.Context, l, h string) (*model.Match, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	return f.find(func(m *model.Match) bool { return m.UserLowID == l && m.UserHighID == h && m.UnmatchedAt == nil }), nil
}
func (f *fakeStore) ClearExpiry(_ context.Context, id string) error {
	f.mu.Lock()
	defer f.mu.Unlock()
	for _, m := range f.matches {
		if m.ID == id {
			m.ExpiresAt = nil
		}
	}
	return nil
}
func (f *fakeStore) Extend(_ context.Context, id, by string, exp, now time.Time) (bool, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	for _, m := range f.matches {
		if m.ID == id && m.CanExtend(now) {
			m.ExpiresAt, m.ExtendedAt, m.ExtendedByID = &exp, &now, &by
			return true, nil
		}
	}
	return false, nil
}

// WithMessage is the chats provider (biz.Conversations).
func (f *fakeStore) WithMessage(_ context.Context, ids []string) (map[string]bool, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	out := map[string]bool{}
	for _, id := range ids {
		out[id] = f.msgs[id]
	}
	return out, nil
}
func (f *fakeStore) Due(_ context.Context, now time.Time, limit int) ([]model.Match, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	var out []model.Match
	for _, m := range f.matches {
		if m.UnmatchedAt == nil && m.ExpiresAt != nil && !m.ExpiresAt.After(now) {
			out = append(out, *m)
		}
	}
	return out, nil
}
func (f *fakeStore) Partners(context.Context, string) ([]string, error) { return nil, nil }

type bus struct {
	mu     sync.Mutex
	topics []string
}

func (b *bus) Publish(_ context.Context, topic string, _ any) error {
	b.mu.Lock()
	defer b.mu.Unlock()
	b.topics = append(b.topics, topic)
	return nil
}
func (b *bus) count(topic string) int {
	b.mu.Lock()
	defer b.mu.Unlock()
	n := 0
	for _, t := range b.topics {
		if t == topic {
			n++
		}
	}
	return n
}

type rt struct {
	mu   sync.Mutex
	sent map[string][]string // user -> types
}

func (r *rt) MatchCreated(_ context.Context, u string, _ biz.MatchView) {
	r.mu.Lock()
	defer r.mu.Unlock()
	r.sent[u] = append(r.sent[u], model.RealtimeCreated)
}
func (r *rt) MatchRemoved(_ context.Context, u, _ string) {
	r.mu.Lock()
	defer r.mu.Unlock()
	r.sent[u] = append(r.sent[u], model.RealtimeRemoved)
}

type jobs struct {
	mu   sync.Mutex
	ids  []string
	fail bool
}

func (j *jobs) Enqueue(context.Context, string, []byte, ...queue.EnqueueOption) (string, error) {
	return "", nil
}
func (j *jobs) EnqueueIn(_ context.Context, _ time.Duration, _ string, _ []byte, opts ...queue.EnqueueOption) (string, error) {
	j.mu.Lock()
	defer j.mu.Unlock()
	if j.fail {
		return "", errors.New("redis down")
	}
	var o queue.EnqueueOptions
	for _, f := range opts {
		f(&o)
	}
	j.ids = append(j.ids, o.ID)
	return o.ID, nil
}
func (j *jobs) Cancel(context.Context, string) error { return nil }

type profiles struct{ hidden map[string]bool }

func (p profiles) PublicProfiles(_ context.Context, _ string, ids []string) (map[string]profilesport.PublicProfile, error) {
	out := map[string]profilesport.PublicProfile{}
	for _, id := range ids {
		if !p.hidden[id] {
			out[id] = profilesport.PublicProfile{}
		}
	}
	return out, nil
}

type blocks struct{ blocked map[string]bool }

func (b blocks) BlockedAmong(_ context.Context, _ string, ids []string) (map[string]bool, error) {
	out := map[string]bool{}
	for _, id := range ids {
		out[id] = b.blocked[id]
	}
	return out, nil
}

type ent struct{}

func (ent) Has(context.Context, string, enum.PaidFeature) (bool, error) { return false, nil }

type previews struct{}

func (previews) BlurPreviews(_ context.Context, ids []string) []photosport.LikePreview {
	return make([]photosport.LikePreview, len(ids))
}

type rig struct {
	st      *fakeStore
	clk     *clock.Fixed
	bus     *bus
	rt      *rt
	job     *jobs
	create  *biz.CreateMatch
	end     *biz.EndMatch
	unmatch *biz.Unmatch
	extend  *biz.ExtendMatch
	expire  *biz.ExpireMatch
	keep    *biz.OnMessageSent
	unseen  *biz.UnseenMatches
	seen    *biz.MarkMatchSeen
	list    *biz.Matches
	match   *biz.Match
	blk     blocks
	pro     profiles
}

func newRig() *rig {
	r := &rig{st: newStore(), clk: clock.NewFixed(time.Date(2026, 10, 31, 12, 0, 0, 0, time.UTC)),
		bus: &bus{}, rt: &rt{sent: map[string][]string{}}, job: &jobs{},
		blk: blocks{blocked: map[string]bool{}}, pro: profiles{hidden: map[string]bool{}}}
	d := biz.Deps{Clock: r.clk, Log: slog.New(slog.NewTextHandler(io.Discard, nil)), Events: r.bus, Announce: r.rt, Jobs: r.job,
		Analytics: observability.NoopAnalytics{}, Profiles: r.pro, Blocks: r.blk, Entitlements: ent{}, Previews: previews{},
		Likes: r.st, Conversations: r.st}
	r.create, r.end, r.unmatch = biz.NewCreateMatch(r.st, d), biz.NewEndMatch(r.st, d), biz.NewUnmatch(r.st, d)
	r.extend, r.expire, r.keep = biz.NewExtendMatch(r.st, d), biz.NewExpireMatch(r.st, d), biz.NewOnMessageSent(r.st, d)
	r.unseen, r.seen, r.list, r.match = biz.NewUnseenMatches(r.st, d), biz.NewMarkMatchSeen(r.st, d), biz.NewMatches(r.st, d), biz.NewMatch(r.st, d)
	return r
}

func (r *rig) mutual(t *testing.T, first, second string) *swipesport.MatchRef {
	t.Helper()
	r.st.like(first, second, false)
	ref, err := r.create.OnPositiveSwipe(t.Context(), swipesport.Swipe{SwiperID: second, TargetID: first, Action: enum.SwipeActionLike, CreatedAt: r.clk.Now()})
	if err != nil || ref == nil {
		t.Fatalf("mutual: %v %v", err, ref)
	}
	return ref
}

func code(err error) string {
	var ae *apperror.Error
	if errors.As(err, &ae) {
		return ae.Code
	}
	return ""
}

// ---- tests ----

func TestNoMatchWithoutReverseLike(t *testing.T) {
	r := newRig()
	ref, err := r.create.OnPositiveSwipe(t.Context(), swipesport.Swipe{SwiperID: "a", TargetID: "b", Action: enum.SwipeActionLike})
	if err != nil || ref != nil {
		t.Fatalf("%v %v", err, ref)
	}
}

func TestMatchCreatedOnceAndAnnouncedToFirstSwiper(t *testing.T) {
	r := newRig()
	ctx := t.Context()
	ref := r.mutual(t, "alice", "bob")
	if !ref.Created || ref.OtherUserID != "alice" || ref.ExpiresAt == nil || !ref.ExpiresAt.Equal(r.clk.Now().Add(model.MatchWindow)) {
		t.Fatalf("%+v", ref)
	}
	// the same pair again returns the same match, not a second one
	r.st.like("bob", "alice", false)
	again, err := r.create.OnPositiveSwipe(ctx, swipesport.Swipe{SwiperID: "alice", TargetID: "bob", Action: enum.SwipeActionLike})
	if err != nil || again == nil || again.MatchID != ref.MatchID || again.Created {
		t.Fatalf("again %v %+v", err, again)
	}
	if len(r.st.matches) != 1 {
		t.Fatalf("matches %d", len(r.st.matches))
	}
	if err := r.create.AfterCommit(ctx, "bob", *ref); err != nil {
		t.Fatal(err)
	}
	if r.bus.count(model.TopicCreated) != 1 {
		t.Fatalf("created events %d", r.bus.count(model.TopicCreated))
	}
	if got := r.rt.sent["alice"]; len(got) != 1 || got[0] != model.RealtimeCreated {
		t.Fatalf("realtime to the first swiper: %v", r.rt.sent)
	}
	if len(r.rt.sent["bob"]) != 0 {
		t.Fatal("the second swiper gets the match in the response, not by socket")
	}
	if len(r.job.ids) != 1 {
		t.Fatalf("expiry job not scheduled: %v", r.job.ids)
	}
}

func TestMatchConcurrentMutualLikesCreateOneRow(t *testing.T) {
	r := newRig()
	r.st.like("a", "b", false)
	r.st.like("b", "a", false)
	var wg sync.WaitGroup
	ids := make(chan string, 40)
	for range 20 {
		for _, p := range [][2]string{{"a", "b"}, {"b", "a"}} {
			wg.Add(1)
			go func() {
				defer wg.Done()
				ref, err := r.create.OnPositiveSwipe(context.Background(), swipesport.Swipe{SwiperID: p[0], TargetID: p[1], Action: enum.SwipeActionLike})
				if err == nil && ref != nil {
					ids <- ref.MatchID
				}
			}()
		}
	}
	wg.Wait()
	close(ids)
	seen := map[string]bool{}
	for id := range ids {
		seen[id] = true
	}
	if len(seen) != 1 || len(r.st.matches) != 1 {
		t.Fatalf("ids=%v rows=%d", seen, len(r.st.matches))
	}
}

func TestSuperLikeFlagFromEitherSide(t *testing.T) {
	r := newRig()
	r.st.like("a", "b", true)
	ref, _ := r.create.OnPositiveSwipe(t.Context(), swipesport.Swipe{SwiperID: "b", TargetID: "a", Action: enum.SwipeActionLike})
	if ref == nil || !ref.IsSuperLike {
		t.Fatalf("%+v", ref)
	}
}

func TestBlockedPairDoesNotMatchAndEndedPairNeverRematches(t *testing.T) {
	r := newRig()
	ctx := t.Context()
	r.blk.blocked["a"] = true
	r.st.like("a", "b", false)
	if ref, err := r.create.OnPositiveSwipe(ctx, swipesport.Swipe{SwiperID: "b", TargetID: "a", Action: enum.SwipeActionLike}); err != nil || ref != nil {
		t.Fatalf("blocked pair matched: %v %v", err, ref)
	}
	r.blk.blocked["a"] = false
	ref := r.mutual(t, "a", "b")
	if err := r.unmatch.Run(ctx, "b", ref.MatchID); err != nil {
		t.Fatal(err)
	}
	// MAT-6: an ended match is not recreated and the swipe reports no match
	if again, err := r.create.OnPositiveSwipe(ctx, swipesport.Swipe{SwiperID: "b", TargetID: "a", Action: enum.SwipeActionLike}); err != nil || again != nil {
		t.Fatalf("rematch: %v %v", err, again)
	}
	if len(r.st.matches) != 1 {
		t.Fatalf("rows %d", len(r.st.matches))
	}
}

func TestUnmatchEffects(t *testing.T) {
	r := newRig()
	ctx := t.Context()
	ref := r.mutual(t, "a", "b")
	// an outsider cannot see it
	if err := r.unmatch.Run(ctx, "c", ref.MatchID); code(err) != apperror.CodeNotFound {
		t.Fatalf("outsider: %v", err)
	}
	if err := r.unmatch.Run(ctx, "a", ref.MatchID); err != nil {
		t.Fatal(err)
	}
	m, _ := r.st.Find(ctx, ref.MatchID)
	if m.UnmatchedAt == nil || *m.EndedReason != "unmatch" || m.UnmatchedByID == nil || *m.UnmatchedByID != "a" {
		t.Fatalf("%+v", m)
	}
	// both members' sockets drop it, with no actor named
	for _, u := range []string{"a", "b"} {
		if got := r.rt.sent[u]; len(got) != 1 || got[0] != model.RealtimeRemoved {
			t.Fatalf("%s: %v", u, got)
		}
	}
	if r.bus.count(model.TopicUnmatched) != 1 {
		t.Fatal("unmatched event")
	}
	// the second unmatch (either member) is NOT_FOUND and publishes nothing more
	if err := r.unmatch.Run(ctx, "b", ref.MatchID); code(err) != apperror.CodeNotFound {
		t.Fatalf("second: %v", err)
	}
	if r.bus.count(model.TopicUnmatched) != 1 {
		t.Fatal("duplicate event")
	}
}

func TestEndAllForAndEndBetween(t *testing.T) {
	r := newRig()
	ctx := t.Context()
	r.mutual(t, "a", "b")
	r.mutual(t, "a", "c")
	r.mutual(t, "d", "e")
	by := "a"
	n, err := r.end.EndAllFor(ctx, "a", model.EndedBlock, &by)
	if err != nil || n != 2 {
		t.Fatalf("%d %v", n, err)
	}
	if ok, _ := r.end.EndBetween(ctx, "d", "e", model.EndedBlock, &by); !ok {
		t.Fatal("d/e not ended")
	}
	if ok, _ := r.end.EndBetween(ctx, "d", "e", model.EndedBlock, &by); ok {
		t.Fatal("ended twice")
	}
}

func TestExtendOnceBeforeDue(t *testing.T) {
	r := newRig()
	ctx := t.Context()
	ref := r.mutual(t, "a", "b")
	first := *ref.ExpiresAt
	got, err := r.extend.Run(ctx, "b", ref.MatchID)
	if err != nil || !got.ExpiresAt.Equal(first.Add(model.ExtendBy)) || got.CanExtend {
		t.Fatalf("%v %+v", err, got)
	}
	if _, err := r.extend.Run(ctx, "a", ref.MatchID); code(err) != apperror.CodeExtendNotAllowed {
		t.Fatalf("second extend: %v", err)
	}
	if r.bus.count(model.TopicExtended) != 1 || len(r.job.ids) != 1 {
		t.Fatalf("events=%d jobs=%v", r.bus.count(model.TopicExtended), r.job.ids)
	}
	// extend after the expiry time is refused
	ref2 := r.mutual(t, "c", "d")
	r.clk.Advance(model.MatchWindow + time.Minute)
	if _, err := r.extend.Run(ctx, "c", ref2.MatchID); code(err) != apperror.CodeExtendNotAllowed {
		t.Fatalf("late extend: %v", err)
	}
}

func TestExpiryJobRules(t *testing.T) {
	r := newRig()
	ctx := t.Context()
	ref := r.mutual(t, "a", "b")
	job := model.ExpireJob{MatchID: ref.MatchID, ExpiresAt: ref.ExpiresAt.UnixMilli()}
	// not yet due
	if ok, _ := r.expire.Run(ctx, job); ok {
		t.Fatal("expired early")
	}
	r.clk.Advance(model.MatchWindow + time.Second)
	// a stale job (the expiry was moved by an extend) does nothing
	if ok, _ := r.expire.Run(ctx, model.ExpireJob{MatchID: ref.MatchID, ExpiresAt: job.ExpiresAt - 1}); ok {
		t.Fatal("stale job ended the match")
	}
	ok, err := r.expire.Run(ctx, job)
	if err != nil || !ok {
		t.Fatalf("expire: %v %v", ok, err)
	}
	m, _ := r.st.Find(ctx, ref.MatchID)
	if *m.EndedReason != "expired" || m.UnmatchedByID != nil {
		t.Fatalf("%+v", m)
	}
	if ok, _ := r.expire.Run(ctx, job); ok {
		t.Fatal("expired twice")
	}
}

func TestExpiryKeptWhenAMessageWasWritten(t *testing.T) {
	r := newRig()
	ctx := t.Context()
	ref := r.mutual(t, "a", "b")
	r.st.msgs[ref.MatchID] = true
	r.clk.Advance(model.MatchWindow + time.Second)
	ok, err := r.expire.Run(ctx, model.ExpireJob{MatchID: ref.MatchID, ExpiresAt: ref.ExpiresAt.UnixMilli()})
	if err != nil || ok {
		t.Fatalf("%v %v", ok, err)
	}
	m, _ := r.st.Find(ctx, ref.MatchID)
	if m.UnmatchedAt != nil || m.ExpiresAt != nil {
		t.Fatalf("match must stay and its expiry be cleared: %+v", m)
	}
}

func TestSweepEndsOnlyDueMatchesWithoutMessages(t *testing.T) {
	r := newRig()
	ctx := t.Context()
	due := r.mutual(t, "a", "b")
	withMsg := r.mutual(t, "c", "d")
	r.st.msgs[withMsg.MatchID] = true
	r.clk.Advance(model.MatchWindow - time.Hour)
	fresh := r.mutual(t, "e", "f")
	r.clk.Advance(time.Hour + time.Second)
	n, err := r.expire.Sweep(ctx)
	if err != nil || n != 1 {
		t.Fatalf("swept %d %v", n, err)
	}
	for id, want := range map[string]bool{due.MatchID: true, withMsg.MatchID: false, fresh.MatchID: false} {
		m, _ := r.st.Find(ctx, id)
		if (m.UnmatchedAt != nil) != want {
			t.Errorf("%s ended=%v want %v", id, m.UnmatchedAt != nil, want)
		}
	}
}

func TestSchedulingFailureDoesNotFailMatch(t *testing.T) {
	r := newRig()
	r.job.fail = true
	ref := r.mutual(t, "a", "b")
	if err := r.create.AfterCommit(t.Context(), "b", *ref); err != nil {
		t.Fatalf("AfterCommit failed on a lost job: %v", err)
	}
}

func TestMessageSentClearsExpiry(t *testing.T) {
	r := newRig()
	ref := r.mutual(t, "a", "b")
	if err := r.keep.Run(t.Context(), model.MessageSentEvent{MatchID: ref.MatchID}); err != nil {
		t.Fatal(err)
	}
	m, _ := r.st.Find(t.Context(), ref.MatchID)
	if m.ExpiresAt != nil {
		t.Fatal("expiry kept")
	}
}

func TestReaderSeenListAndHidden(t *testing.T) {
	r := newRig()
	ctx := t.Context()
	ref := r.mutual(t, "a", "b") // a liked first, b swiped second
	// the second swiper has seen it; the first has not
	if u, _ := r.unseen.Run(ctx, "b"); len(u) != 0 {
		t.Fatalf("b unseen %d", len(u))
	}
	u, _ := r.unseen.Run(ctx, "a")
	if len(u) != 1 || !u[0].IsNew {
		t.Fatalf("a unseen %+v", u)
	}
	if err := r.seen.Run(ctx, "a", ref.MatchID); err != nil {
		t.Fatal(err)
	}
	if u, _ := r.unseen.Run(ctx, "a"); len(u) != 0 {
		t.Fatal("still unseen")
	}
	if err := r.seen.Run(ctx, "a", ref.MatchID); err != nil {
		t.Fatalf("not idempotent: %v", err)
	}
	// a hidden member drops out of the list and the single read
	r.pro.hidden["b"] = true
	page, err := r.list.Run(ctx, "a", 10, "")
	if err != nil || len(page.Data) != 0 {
		t.Fatalf("hidden listed: %v %+v", err, page)
	}
	if _, err := r.match.Run(ctx, "a", ref.MatchID); code(err) != apperror.CodeNotFound {
		t.Fatalf("hidden read: %v", err)
	}
}

func TestListPagesNewestFirstWithCursor(t *testing.T) {
	r := newRig()
	ctx := t.Context()
	var want []string
	for _, o := range []string{"b", "c", "d", "e", "f"} {
		r.clk.Advance(time.Minute)
		ref := r.mutual(t, "a", o)
		want = append([]string{ref.MatchID}, want...)
	}
	var got []string
	after := ""
	for range 5 {
		p, err := r.list.Run(ctx, "a", 2, after)
		if err != nil {
			t.Fatal(err)
		}
		for _, m := range p.Data {
			got = append(got, m.ID)
		}
		if !p.PageInfo.HasNextPage {
			break
		}
		after = *p.PageInfo.EndCursor
	}
	b, _ := json.Marshal(got)
	w, _ := json.Marshal(want)
	if string(b) != string(w) {
		t.Fatalf("got %s want %s", b, w)
	}
	// a garbage cursor restarts the list instead of failing
	if p, err := r.list.Run(ctx, "a", 2, "%%%"); err != nil || len(p.Data) != 2 {
		t.Fatalf("bad cursor: %v %+v", err, p)
	}
}
