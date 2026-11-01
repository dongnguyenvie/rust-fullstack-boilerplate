package biz_test

import (
	"context"
	"errors"
	"io"
	"log/slog"
	"slices"
	"testing"
	"time"

	"api/common/clock"
	"api/common/ids"
	"api/internal/enum"
	"api/module/safety/biz"
	"api/module/safety/model"
)

// events records published topics.
type events struct{ topics []string }

func (e *events) Publish(_ context.Context, topic string, _ any) error {
	e.topics = append(e.topics, topic)
	return nil
}

// members is the users side: a status per member id.
type members struct {
	status map[string]enum.MemberStatus
}

func (m *members) Exists(_ context.Context, id string) (bool, error) {
	_, ok := m.status[id]
	return ok, nil
}

func (m *members) Status(_ context.Context, id string) (enum.MemberStatus, bool, error) {
	s, ok := m.status[id]
	return s, ok, nil
}

func (m *members) TransitionStatus(_ context.Context, id string, from, to enum.MemberStatus) (bool, error) {
	if m.status[id] != from {
		return false, nil
	}
	m.status[id] = to
	return true, nil
}

// store covers the stores of BlockUser, AutoHide, RaiseFlag and BlockReads.
type store struct {
	blocks     map[string]bool // blocker|blocked
	reporters  int
	flags      map[enum.UserFlagType]*model.UserFlag
	urgent     int
	trustedAsk int
}

func newStore() *store {
	return &store{blocks: map[string]bool{}, flags: map[enum.UserFlagType]*model.UserFlag{}}
}

func (s *store) InTx(ctx context.Context, fn func(context.Context) error) error { return fn(ctx) }

func (s *store) CreateBlock(_ context.Context, b *model.Block) (bool, error) {
	k := b.BlockerID + "|" + b.BlockedID
	if s.blocks[k] {
		return false, nil
	}
	s.blocks[k] = true
	return true, nil
}

func (s *store) either(a, b string) bool { return s.blocks[a+"|"+b] || s.blocks[b+"|"+a] }

func (s *store) BlockedAmong(_ context.Context, viewer string, others []string) ([]string, error) {
	var out []string
	for _, o := range others {
		if s.either(viewer, o) {
			out = append(out, o)
		}
	}
	return out, nil
}

func (s *store) BlockedIDs(_ context.Context, user string) ([]string, error) {
	var out []string
	for k := range s.blocks {
		var a, b string
		a, b = k[:len(k)/2], k[len(k)/2+1:]
		if a == user {
			out = append(out, b)
		} else if b == user {
			out = append(out, a)
		}
	}
	return out, nil
}

func (s *store) IsBlocked(_ context.Context, a, b string) (bool, error) { return s.either(a, b), nil }

func (s *store) TrustedOpenReporters(context.Context, string, time.Time) (int, error) {
	s.trustedAsk++
	return s.reporters, nil
}

func (s *store) RaiseOpenReportsToUrgent(context.Context, string, time.Time) error {
	s.urgent++
	return nil
}

func (s *store) HasOpenFlag(_ context.Context, _ string, t enum.UserFlagType) (bool, error) {
	return s.flags[t] != nil, nil
}

func (s *store) OpenFlag(_ context.Context, _ string, t enum.UserFlagType) (*model.UserFlag, error) {
	return s.flags[t], nil
}

func (s *store) CreateFlag(_ context.Context, f *model.UserFlag) error {
	s.flags[f.Type] = f
	return nil
}

func (s *store) SetFlagPriority(_ context.Context, id string, p enum.ModerationPriority, _ time.Time) error {
	for _, f := range s.flags {
		if f.ID == id {
			f.Priority = p
		}
	}
	return nil
}

func deps(m *members, ev *events) biz.Deps {
	return biz.Deps{
		Events: ev, Members: m, Clock: clock.NewFixed(time.Date(2026, 11, 1, 9, 0, 0, 0, time.UTC)),
		Log: slog.New(slog.NewTextHandler(io.Discard, nil)),
	}
}

func TestAutoHide(t *testing.T) {
	ctx := context.Background()
	reported := ids.New()
	setup := func() (*store, *members, *events, *biz.AutoHide) {
		st, m, ev := newStore(), &members{status: map[string]enum.MemberStatus{reported: enum.MemberStatusActive}}, &events{}
		d := deps(m, ev)
		return st, m, ev, biz.NewAutoHide(st, biz.NewRaiseFlag(st, d), d)
	}
	report := func(lowTrust bool) *model.Report {
		return &model.Report{ID: ids.New(), ReportedID: reported, IsLowTrust: lowTrust}
	}

	t.Run("UNDERAGE hides at once", func(t *testing.T) {
		st, m, ev, uc := setup()
		if err := uc.Run(ctx, report(false), enum.ReportReasonUnderage); err != nil {
			t.Fatal(err)
		}
		if m.status[reported] != enum.MemberStatusHidden {
			t.Fatalf("status = %s, want HIDDEN", m.status[reported])
		}
		f := st.flags[enum.UserFlagTypeAutoHidden]
		if f == nil || f.Priority != enum.ModerationPriorityUrgent || st.urgent != 1 {
			t.Fatalf("flag = %+v, urgent raises = %d", f, st.urgent)
		}
		if !slices.Contains(ev.topics, model.TopicAutoHidden) {
			t.Fatalf("events = %v, want %s", ev.topics, model.TopicAutoHidden)
		}
		if st.trustedAsk != 0 {
			t.Fatal("the reporter count was read for an underage report")
		}
	})

	t.Run("enough distinct trusted reporters hide, fewer do not", func(t *testing.T) {
		st, m, _, uc := setup()
		st.reporters = model.Rules.AutoHideReporters - 1
		if err := uc.Run(ctx, report(false), enum.ReportReasonSpamScam); err != nil {
			t.Fatal(err)
		}
		if m.status[reported] != enum.MemberStatusActive || len(st.flags) != 0 {
			t.Fatalf("hidden below the threshold: %s, %v", m.status[reported], st.flags)
		}
		st.reporters = model.Rules.AutoHideReporters
		if err := uc.Run(ctx, report(false), enum.ReportReasonSpamScam); err != nil {
			t.Fatal(err)
		}
		if m.status[reported] != enum.MemberStatusHidden || st.flags[enum.UserFlagTypeAutoHidden] == nil {
			t.Fatalf("not hidden at the threshold: %s, %v", m.status[reported], st.flags)
		}
	})

	t.Run("a paused member stays paused", func(t *testing.T) {
		st, m, _, uc := setup()
		m.status[reported] = enum.MemberStatusPaused
		if err := uc.Run(ctx, report(false), enum.ReportReasonUnderage); err != nil {
			t.Fatal(err)
		}
		if m.status[reported] != enum.MemberStatusPaused || st.flags[enum.UserFlagTypeAutoHidden] == nil {
			t.Fatalf("status = %s, flag = %v", m.status[reported], st.flags)
		}
	})

	t.Run("low-trust reports trigger neither", func(t *testing.T) {
		st, m, ev, uc := setup()
		st.reporters = 99
		for _, r := range []enum.ReportReason{enum.ReportReasonUnderage, enum.ReportReasonSpamScam} {
			if err := uc.Run(ctx, report(true), r); err != nil {
				t.Fatal(err)
			}
		}
		if m.status[reported] != enum.MemberStatusActive || len(st.flags) != 0 || len(ev.topics) != 0 {
			t.Fatalf("low-trust report hid: %s, %v, %v", m.status[reported], st.flags, ev.topics)
		}
	})

	t.Run("a second hide keeps one flag and one event", func(t *testing.T) {
		st, _, ev, uc := setup()
		for range 2 {
			if err := uc.Run(ctx, report(false), enum.ReportReasonUnderage); err != nil {
				t.Fatal(err)
			}
		}
		n := 0
		for _, topic := range ev.topics {
			if topic == model.TopicAutoHidden {
				n++
			}
		}
		if n != 1 || len(st.flags) != 1 {
			t.Fatalf("autoHidden events = %d, flags = %d, want 1 each", n, len(st.flags))
		}
	})
}

func TestBlockUser(t *testing.T) {
	ctx := context.Background()
	me, other := ids.New(), ids.New()
	m := &members{status: map[string]enum.MemberStatus{me: enum.MemberStatusActive, other: enum.MemberStatusActive}}
	st, ev := newStore(), &events{}
	uc := biz.NewBlockUser(st, deps(m, ev))

	if err := uc.Run(ctx, me, me); !errors.Is(err, model.ErrInvalidTarget) {
		t.Fatalf("self: %v, want INVALID_TARGET", err)
	}
	if err := uc.Run(ctx, me, ids.New()); !errors.Is(err, model.ErrNotFound) {
		t.Fatalf("unknown: %v, want NOT_FOUND", err)
	}
	if err := uc.Run(ctx, me, "not-an-id"); !errors.Is(err, model.ErrNotFound) {
		t.Fatalf("malformed id: %v, want NOT_FOUND", err)
	}
	for range 2 {
		if err := uc.Run(ctx, me, other); err != nil {
			t.Fatal(err)
		}
	}
	if len(st.blocks) != 1 || len(ev.topics) != 1 || ev.topics[0] != model.TopicBlocked {
		t.Fatalf("blocks = %v, events = %v; want one block and one event (idempotent)", st.blocks, ev.topics)
	}
}

func TestBlockReadsEitherWay(t *testing.T) {
	ctx := context.Background()
	a, b, c := ids.New(), ids.New(), ids.New()
	st := newStore()
	st.blocks[a+"|"+b] = true // a blocked b
	st.blocks[c+"|"+a] = true // c blocked a
	r := biz.NewBlockReads(st)

	got, err := r.BlockedAmong(ctx, a, []string{b, c})
	if err != nil || !got[b] || !got[c] {
		t.Fatalf("viewer a: %v, %v; want b and c", got, err)
	}
	got, err = r.BlockedAmong(ctx, b, []string{a, c})
	if err != nil || !got[a] || got[c] {
		t.Fatalf("viewer b: %v, %v; want only a", got, err)
	}
	if got, _ := r.BlockedAmong(ctx, a, nil); len(got) != 0 {
		t.Fatalf("no ids: %v", got)
	}
	for _, pair := range [][2]string{{a, b}, {b, a}, {c, a}, {a, c}} {
		if ok, _ := r.IsBlocked(ctx, pair[0], pair[1]); !ok {
			t.Fatalf("IsBlocked(%s, %s) = false", pair[0], pair[1])
		}
	}
	if ok, _ := r.IsBlocked(ctx, b, c); ok {
		t.Fatal("b and c are not blocked")
	}
	ids1, _ := r.BlockedIDs(ctx, a)
	slices.Sort(ids1)
	want := []string{b, c}
	slices.Sort(want)
	if !slices.Equal(ids1, want) {
		t.Fatalf("BlockedIDs(a) = %v, want %v", ids1, want)
	}
}
