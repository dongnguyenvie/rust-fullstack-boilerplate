package biz_test

import (
	"context"
	"errors"
	"io"
	"log/slog"
	"sync"
	"testing"
	"time"

	"api/common/apperror"
	"api/common/clock"
	"api/component/audit"
	"api/component/queue"
	"api/internal/enum"
	"api/module/moderation/biz"
	"api/module/moderation/model"
)

type actStore struct {
	biz.Store
	actions []model.Action
	bans    []model.BanEntry
	deleted int
}

func (s *actStore) InTx(ctx context.Context, fn func(context.Context) error) error { return fn(ctx) }

func (s *actStore) CreateAction(_ context.Context, a *model.Action) error {
	s.actions = append(s.actions, *a)
	return nil
}

func (s *actStore) InsertBanEntries(_ context.Context, rows []model.BanEntry) (int, error) {
	s.bans = append(s.bans, rows...)
	return len(rows), nil
}

func (s *actStore) DeleteBanEntriesOfBans(context.Context, string) (int, error) {
	s.deleted++
	return len(s.bans), nil
}

type accounts struct {
	biz.Accounts
	state   biz.AccountState
	status  *enum.MemberStatus
	until   *time.Time
	revoked int
}

func (a *accounts) States(_ context.Context, ids []string) (map[string]biz.AccountState, error) {
	return map[string]biz.AccountState{ids[0]: a.state}, nil
}

func (a *accounts) SetStatus(_ context.Context, _ string, s enum.MemberStatus, until *time.Time) error {
	a.status, a.until = &s, until
	return nil
}

func (a *accounts) RevokeSessions(context.Context, string) error { a.revoked++; return nil }

func (a *accounts) IdentityValues(context.Context, string) ([]biz.IdentityValue, error) {
	return []biz.IdentityValue{{Kind: model.BanKindEmail, Value: " Bad@Example.com "}}, nil
}

type flags struct {
	biz.UserFlags
	resolved []string
}

func (f *flags) ResolveAutoHide(_ context.Context, _, resolution string, _ time.Time) error {
	f.resolved = append(f.resolved, resolution)
	return nil
}

type pub struct{ topics []string }

func (p *pub) Publish(_ context.Context, topic string, _ any) error {
	p.topics = append(p.topics, topic)
	return nil
}

type jobs struct {
	mu       sync.Mutex
	enqueued []string
	delay    time.Duration
}

func (j *jobs) Enqueue(ctx context.Context, name string, p []byte, o ...queue.EnqueueOption) (string, error) {
	return j.EnqueueIn(ctx, 0, name, p, o...)
}

func (j *jobs) EnqueueIn(_ context.Context, d time.Duration, name string, _ []byte, _ ...queue.EnqueueOption) (string, error) {
	j.mu.Lock()
	defer j.mu.Unlock()
	j.enqueued, j.delay = append(j.enqueued, name), d
	return "", nil
}

func (j *jobs) Cancel(context.Context, string) error { return nil }

type auditSink struct{ events []audit.Event }

func (a *auditSink) Write(_ context.Context, e audit.Event) error {
	a.events = append(a.events, e)
	return nil
}

type actRig struct {
	st   *actStore
	acc  *accounts
	fl   *flags
	ev   *pub
	jobs *jobs
	aud  *auditSink
	uc   *biz.Act
}

func newActRig(state biz.AccountState) *actRig {
	r := &actRig{st: &actStore{}, acc: &accounts{state: state}, fl: &flags{}, ev: &pub{}, jobs: &jobs{}, aud: &auditSink{}}
	r.uc = biz.NewAct(r.st, biz.Deps{
		Clock: clock.NewFixed(time.Date(2026, 11, 1, 9, 0, 0, 0, time.UTC)), Log: slog.New(slog.NewTextHandler(io.Discard, nil)),
		Events: r.ev, Jobs: r.jobs, Audit: r.aud, Config: biz.Config{BanListSecret: "secret"},
		Accounts: r.acc, Flags: r.fl,
	})
	return r
}

func in(t enum.ModerationActionType) biz.ActInput {
	return biz.ActInput{UserID: "u1", Type: t, Reason: "spam", Note: "a long enough note", Days: 7}
}

func code(t *testing.T, err error) string {
	t.Helper()
	var ae *apperror.Error
	if !errors.As(err, &ae) {
		t.Fatalf("want an apperror, got %v", err)
	}
	return ae.Code
}

func TestActTransitions(t *testing.T) {
	ctx := context.Background()
	active := biz.AccountState{Exists: true, Status: enum.MemberStatusActive, OnboardingCompleted: true}

	t.Run("warn leaves an active member as is", func(t *testing.T) {
		r := newActRig(active)
		if _, err := r.uc.Run(ctx, "staff", in(enum.ModerationActionTypeWarn), nil); err != nil {
			t.Fatal(err)
		}
		if r.acc.status != nil || r.acc.revoked != 0 || len(r.st.actions) != 1 {
			t.Fatalf("status = %v, revoked = %d, actions = %d", r.acc.status, r.acc.revoked, len(r.st.actions))
		}
	})

	t.Run("warn ends an auto-hide", func(t *testing.T) {
		r := newActRig(biz.AccountState{Exists: true, Status: enum.MemberStatusHidden, OnboardingCompleted: true})
		if _, err := r.uc.Run(ctx, "staff", in(enum.ModerationActionTypeWarn), nil); err != nil {
			t.Fatal(err)
		}
		if r.acc.status == nil || *r.acc.status != enum.MemberStatusActive {
			t.Fatalf("status = %v, want ACTIVE", r.acc.status)
		}
	})

	t.Run("suspend sets SUSPENDED until the end, revokes sessions and schedules the end", func(t *testing.T) {
		r := newActRig(active)
		if _, err := r.uc.Run(ctx, "staff", in(enum.ModerationActionTypeSuspend), nil); err != nil {
			t.Fatal(err)
		}
		if r.acc.status == nil || *r.acc.status != enum.MemberStatusSuspended || r.acc.until == nil {
			t.Fatalf("status = %v until = %v", r.acc.status, r.acc.until)
		}
		if r.acc.revoked != 1 || len(r.jobs.enqueued) != 1 || r.jobs.enqueued[0] != model.JobEndSuspension || r.jobs.delay != 7*24*time.Hour {
			t.Fatalf("revoked = %d, jobs = %v, delay = %v", r.acc.revoked, r.jobs.enqueued, r.jobs.delay)
		}
	})

	t.Run("suspend needs 1 to 90 days", func(t *testing.T) {
		for _, days := range []int{0, 91} {
			r := newActRig(active)
			i := in(enum.ModerationActionTypeSuspend)
			i.Days = days
			if _, err := r.uc.Run(ctx, "staff", i, nil); code(t, err) != apperror.CodeInvalidDuration {
				t.Fatalf("days %d: %v", days, err)
			}
		}
	})

	t.Run("ban sets BANNED, lists the identity hashed and revokes sessions", func(t *testing.T) {
		r := newActRig(active)
		if _, err := r.uc.Run(ctx, "staff", in(enum.ModerationActionTypeBan), nil); err != nil {
			t.Fatal(err)
		}
		if r.acc.status == nil || *r.acc.status != enum.MemberStatusBanned || r.acc.revoked != 1 {
			t.Fatalf("status = %v, revoked = %d", r.acc.status, r.acc.revoked)
		}
		if len(r.st.bans) != 1 || len(r.st.bans[0].ValueHash) != 64 || r.st.bans[0].Reason != "spam" {
			t.Fatalf("ban entries = %+v", r.st.bans)
		}
		if len(r.aud.events) != 1 || len(r.ev.topics) != 1 || r.ev.topics[0] != model.TopicActionTaken {
			t.Fatalf("audit = %d, events = %v", len(r.aud.events), r.ev.topics)
		}
	})

	t.Run("a banned member cannot be suspended", func(t *testing.T) {
		r := newActRig(biz.AccountState{Exists: true, Status: enum.MemberStatusBanned})
		if _, err := r.uc.Run(ctx, "staff", in(enum.ModerationActionTypeSuspend), nil); code(t, err) != apperror.CodeInvalidTarget {
			t.Fatalf("err = %v", err)
		}
	})

	t.Run("restore returns a sanctioned member to ACTIVE, or ONBOARDING before onboarding, and clears the ban list", func(t *testing.T) {
		for completed, want := range map[bool]enum.MemberStatus{true: enum.MemberStatusActive, false: enum.MemberStatusOnboarding} {
			r := newActRig(biz.AccountState{Exists: true, Status: enum.MemberStatusBanned, OnboardingCompleted: completed})
			if _, err := r.uc.Run(ctx, "staff", in(enum.ModerationActionTypeRestore), nil); err != nil {
				t.Fatal(err)
			}
			if r.acc.status == nil || *r.acc.status != want || r.st.deleted != 1 {
				t.Fatalf("onboarded %v: status = %v, deleted = %d; want %s", completed, r.acc.status, r.st.deleted, want)
			}
		}
	})

	t.Run("note and reason are required, an unknown member is NOT_FOUND", func(t *testing.T) {
		r := newActRig(active)
		i := in(enum.ModerationActionTypeWarn)
		i.Note = "short"
		if _, err := r.uc.Run(ctx, "staff", i, nil); code(t, err) != apperror.CodeNoteRequired {
			t.Fatalf("note: %v", err)
		}
		i = in(enum.ModerationActionTypeWarn)
		i.Reason = " "
		if _, err := r.uc.Run(ctx, "staff", i, nil); code(t, err) != apperror.CodeReasonRequired {
			t.Fatalf("reason: %v", err)
		}
		r = newActRig(biz.AccountState{})
		if _, err := r.uc.Run(ctx, "staff", in(enum.ModerationActionTypeWarn), nil); code(t, err) != apperror.CodeNotFound {
			t.Fatalf("unknown: %v", err)
		}
	})
}
