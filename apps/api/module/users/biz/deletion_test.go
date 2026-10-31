package biz_test

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"log/slog"
	"sync"
	"testing"
	"time"

	"api/common/apperror"
	"api/common/clock"
	eventsmem "api/component/events/memory"
	"api/component/observability"
	"api/component/queue"
	"api/component/uploadprovider"
	"api/internal/enum"
	authport "api/module/auth/port"
	"api/module/users/biz"
	"api/module/users/model"
)

// store embeds the interface: only the methods a test needs are written, any other call panics.
type store struct {
	biz.Store
	mu      sync.Mutex
	users   map[string]*model.User
	purged  []string
	exports []model.DataExport
}

func (s *store) FindUser(_ context.Context, id string) (*model.User, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if u := s.users[id]; u != nil {
		c := *u
		return &c, nil
	}
	return nil, nil
}

func (s *store) InTx(ctx context.Context, fn func(context.Context) error) error { return fn(ctx) }

func (s *store) MarkDeleted(_ context.Context, id string, now, purgeAfter time.Time, reason *string) (bool, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	u := s.users[id]
	if u == nil || u.Status == "DELETED" {
		return false, nil
	}
	prev := u.Status
	u.StatusBeforeDeletion, u.Status, u.DeletedAt, u.PurgeAfter, u.DeletionReason = &prev, "DELETED", &now, &purgeAfter, reason
	return true, nil
}

func (s *store) Restore(_ context.Context, id, status string) (bool, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	u := s.users[id]
	if u == nil || u.Status != "DELETED" || u.PurgedAt != nil {
		return false, nil
	}
	u.Status, u.DeletedAt, u.PurgeAfter = status, nil, nil
	return true, nil
}

// identities is the auth side users reads: only the Apple grant and the purge are used.
type identities struct {
	authport.UsersReads
	grantEnc string
}

func (i *identities) AppleGrantOf(context.Context, string) (string, string, bool, error) {
	return i.grantEnc, "client", i.grantEnc != "", nil
}

func (i *identities) PurgeMember(context.Context, string) error { return nil }

func (s *store) OverduePurges(_ context.Context, before time.Time, _ int) ([]model.User, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	var out []model.User
	for _, u := range s.users {
		if u.Status == "DELETED" && u.PurgedAt == nil && u.PurgeAfter != nil && u.PurgeAfter.Before(before) {
			out = append(out, *u)
		}
	}
	return out, nil
}

func (s *store) ExportsOf(context.Context, string) ([]model.DataExport, error) { return s.exports, nil }

func (s *store) PurgeUser(_ context.Context, id string) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.purged = append(s.purged, id)
	now := time.Now()
	s.users[id].PurgedAt = &now
	return nil
}

type accounts struct {
	biz.Accounts
	revoked  []string
	restored map[string]string
	started  []string
}

func (a *accounts) RevokeAllSessions(_ context.Context, id string) error {
	a.revoked = append(a.revoked, id)
	return nil
}

func (a *accounts) RedeemRestoreToken(_ context.Context, token string) (string, bool, error) {
	id, ok := a.restored[token]
	delete(a.restored, token)
	return id, ok, nil
}

func (a *accounts) StartSession(_ context.Context, id string, _ authport.DeviceInput, _ authport.ClientMeta) (authport.AuthPayload, error) {
	a.started = append(a.started, id)
	return authport.AuthPayload{AccessToken: "at", User: authport.AuthUser{ID: id}}, nil
}

func (a *accounts) RevokeAppleGrant(context.Context, string, string) error { return nil }

type jobs struct {
	mu       sync.Mutex
	enqueued []enq
	canceled []string
}

type enq struct {
	name  string
	delay time.Duration
	id    string
	body  []byte
}

func (j *jobs) Enqueue(ctx context.Context, name string, p []byte, o ...queue.EnqueueOption) (string, error) {
	return j.EnqueueIn(ctx, 0, name, p, o...)
}

func (j *jobs) EnqueueIn(_ context.Context, d time.Duration, name string, p []byte, o ...queue.EnqueueOption) (string, error) {
	var opts queue.EnqueueOptions
	for _, f := range o {
		f(&opts)
	}
	j.mu.Lock()
	defer j.mu.Unlock()
	j.enqueued = append(j.enqueued, enq{name: name, delay: d, id: opts.ID, body: p})
	return opts.ID, nil
}

func (j *jobs) Cancel(_ context.Context, id string) error {
	j.canceled = append(j.canceled, id)
	return nil
}

type uploads struct {
	uploadprovider.Provider
	deleted []string
}

func (u *uploads) Delete(_ context.Context, key string) error {
	u.deleted = append(u.deleted, key)
	return nil
}

type rig struct {
	del     *biz.DeleteAccount
	restore *biz.RestoreAccount
	purge   *biz.PurgeAccount
	sweep   *biz.PurgeSweep
	st      *store
	ident   *identities
	acc     *accounts
	jobs    *jobs
	up      *uploads
	clk     *clock.Fixed
	ps      *eventsmem.Outbox
}

func newRig(t *testing.T) *rig {
	t.Helper()
	r := &rig{
		st:   &store{users: map[string]*model.User{}},
		acc:  &accounts{restored: map[string]string{}},
		jobs: &jobs{},
		up:   &uploads{},
		clk:  clock.NewFixed(time.Date(2026, 3, 1, 9, 0, 0, 0, time.UTC)),
		ps:   eventsmem.New(nil),
	}
	r.ident = &identities{}
	d := biz.Deps{
		Log: slog.New(slog.NewTextHandler(io.Discard, nil)), Clock: r.clk, Events: r.ps,
		Jobs: r.jobs, Uploads: r.up, Analytics: observability.NoopAnalytics{}, Accounts: r.acc, Identities: r.ident,
	}
	r.del, r.restore = biz.NewDeleteAccount(r.st, d), biz.NewRestoreAccount(r.st, d)
	r.purge, r.sweep = biz.NewPurgeAccount(r.st, d), biz.NewPurgeSweep(r.st, d)
	return r
}

func (r *rig) add(id, status string) *model.User {
	u := &model.User{ID: id, Email: id + "@b.co", Status: status}
	r.st.users[id] = u
	return u
}

func errCode(t *testing.T, err error) string {
	t.Helper()
	var e *apperror.Error
	if !errors.As(err, &e) {
		t.Fatalf("not an apperror: %v", err)
	}
	return e.Code
}

func TestDeleteAccount(t *testing.T) {
	t.Run("marks deleted, ends sessions, schedules the purge 30 days out, publishes", func(t *testing.T) {
		r := newRig(t)
		r.add("u1", "ACTIVE")
		reason := "  leaving  "
		d, err := r.del.Run(t.Context(), "u1", &reason)
		if err != nil {
			t.Fatal(err)
		}
		if want := d.DeletedAt.Add(30 * 24 * time.Hour); !d.PurgeAt.Equal(want) {
			t.Fatalf("purgeAt %s want %s", d.PurgeAt, want)
		}
		u := r.st.users["u1"]
		if u.Status != "DELETED" || u.DeletionReason == nil || *u.DeletionReason != "leaving" || *u.StatusBeforeDeletion != "ACTIVE" {
			t.Fatalf("%+v", u)
		}
		if len(r.acc.revoked) != 1 || r.acc.revoked[0] != "u1" {
			t.Fatalf("sessions not revoked: %v", r.acc.revoked)
		}
		if len(r.jobs.enqueued) != 1 || r.jobs.enqueued[0].name != model.JobPurgeAccount || r.jobs.enqueued[0].delay != 30*24*time.Hour {
			t.Fatalf("jobs %+v", r.jobs.enqueued)
		}
		published := r.ps.Published(model.TopicDeleted)
		if len(published) != 1 {
			t.Fatal("users.deleted not published")
		}
		var ev model.LifecycleEvent
		_ = json.Unmarshal(published[0].Payload, &ev)
		if ev.UserID != "u1" {
			t.Fatalf("event %+v", ev)
		}
	})
	t.Run("deleting twice or an unknown member is not found", func(t *testing.T) {
		r := newRig(t)
		r.add("u1", "ACTIVE")
		_, _ = r.del.Run(t.Context(), "u1", nil)
		if _, err := r.del.Run(t.Context(), "u1", nil); errCode(t, err) != apperror.CodeNotFound {
			t.Fatal(err)
		}
		if _, err := r.del.Run(t.Context(), "nobody", nil); errCode(t, err) != apperror.CodeNotFound {
			t.Fatal(err)
		}
	})
	t.Run("a suspended or banned member can delete (ACC-64)", func(t *testing.T) {
		for _, st := range []string{"SUSPENDED", "BANNED"} {
			r := newRig(t)
			r.add("u1", st)
			if _, err := r.del.Run(t.Context(), "u1", nil); err != nil {
				t.Fatalf("%s: %v", st, err)
			}
		}
	})
	t.Run("a stored Apple grant is revoked through a job", func(t *testing.T) {
		r := newRig(t)
		r.add("u1", "ACTIVE")
		r.ident.grantEnc = "enc"
		_, _ = r.del.Run(t.Context(), "u1", nil)
		found := false
		for _, e := range r.jobs.enqueued {
			found = found || e.name == model.JobRevokeAppleGrant
		}
		if !found {
			t.Fatal("apple revoke job not enqueued")
		}
	})
}

func TestRestoreAccount(t *testing.T) {
	deleted := func(r *rig, status, before string, onboarded bool) {
		u := r.add("u1", "DELETED")
		purge := r.clk.Now().Add(10 * 24 * time.Hour)
		u.PurgeAfter, u.StatusBeforeDeletion = &purge, &before
		if onboarded {
			now := r.clk.Now()
			u.OnboardingCompletedAt = &now
		}
		r.acc.restored["tok"] = "u1"
	}
	dev := authport.DeviceInput{DeviceID: "d", Platform: enum.DevicePlatformIos}
	t.Run("restores an onboarded member to ACTIVE and opens a session", func(t *testing.T) {
		r := newRig(t)
		deleted(r, "", "ACTIVE", true)
		p, err := r.restore.Run(t.Context(), "tok", dev, authport.ClientMeta{})
		if err != nil || p.AccessToken == "" {
			t.Fatalf("%+v %v", p, err)
		}
		if r.st.users["u1"].Status != "ACTIVE" || len(r.jobs.canceled) != 1 {
			t.Fatalf("status %s canceled %v", r.st.users["u1"].Status, r.jobs.canceled)
		}
	})
	t.Run("never onboarded goes back to ONBOARDING", func(t *testing.T) {
		r := newRig(t)
		deleted(r, "", "ONBOARDING", false)
		if _, err := r.restore.Run(t.Context(), "tok", dev, authport.ClientMeta{}); err != nil {
			t.Fatal(err)
		}
		if r.st.users["u1"].Status != "ONBOARDING" {
			t.Fatal(r.st.users["u1"].Status)
		}
	})
	t.Run("a suspension survives a restore and no session opens", func(t *testing.T) {
		r := newRig(t)
		deleted(r, "", "SUSPENDED", true)
		_, err := r.restore.Run(t.Context(), "tok", dev, authport.ClientMeta{})
		if errCode(t, err) != apperror.CodeAccountSuspended {
			t.Fatal(err)
		}
		if len(r.acc.started) != 0 {
			t.Fatal("a suspended member got a session")
		}
	})
	t.Run("a ban survives a restore", func(t *testing.T) {
		r := newRig(t)
		deleted(r, "", "BANNED", true)
		if _, err := r.restore.Run(t.Context(), "tok", dev, authport.ClientMeta{}); errCode(t, err) != apperror.CodeAccountBanned {
			t.Fatal(err)
		}
		if len(r.acc.started) != 0 {
			t.Fatal("a banned member got a session")
		}
	})
	t.Run("unknown token, token reuse and a window that passed are unavailable", func(t *testing.T) {
		r := newRig(t)
		deleted(r, "", "ACTIVE", true)
		if _, err := r.restore.Run(t.Context(), "bad", dev, authport.ClientMeta{}); errCode(t, err) != apperror.CodeRestoreUnavailable {
			t.Fatal(err)
		}
		r.clk.Advance(11 * 24 * time.Hour)
		if _, err := r.restore.Run(t.Context(), "tok", dev, authport.ClientMeta{}); errCode(t, err) != apperror.CodeRestoreUnavailable {
			t.Fatalf("past purgeAfter: %v", err)
		}
		if _, err := r.restore.Run(t.Context(), "tok", dev, authport.ClientMeta{}); errCode(t, err) != apperror.CodeRestoreUnavailable {
			t.Fatalf("token reuse: %v", err)
		}
	})
}

func purgePayload(id string) []byte { b, _ := json.Marshal(map[string]string{"userId": id}); return b }

func TestPurge(t *testing.T) {
	t.Run("purges a deleted member whose time came, deleting export files first", func(t *testing.T) {
		r := newRig(t)
		u := r.add("u1", "DELETED")
		due := r.clk.Now().Add(-time.Minute)
		u.PurgeAfter = &due
		key := "exports/u1.zip"
		r.st.exports = []model.DataExport{{StorageKey: &key}}
		if err := r.purge.Run(t.Context(), purgePayload("u1")); err != nil {
			t.Fatal(err)
		}
		if len(r.st.purged) != 1 || len(r.up.deleted) != 1 || r.up.deleted[0] != key {
			t.Fatalf("purged %v deleted %v", r.st.purged, r.up.deleted)
		}
		if len(r.ps.Published(model.TopicPurged)) != 1 {
			t.Fatal("users.purged not published")
		}
		// idempotent
		if err := r.purge.Run(t.Context(), purgePayload("u1")); err != nil || len(r.st.purged) != 1 {
			t.Fatalf("second run: %v purged %v", err, r.st.purged)
		}
	})
	t.Run("a restored, unknown or active member is left alone", func(t *testing.T) {
		r := newRig(t)
		r.add("active", "ACTIVE")
		for _, id := range []string{"active", "ghost"} {
			if err := r.purge.Run(t.Context(), purgePayload(id)); err != nil {
				t.Fatal(err)
			}
		}
		if len(r.st.purged) != 0 {
			t.Fatalf("purged %v", r.st.purged)
		}
	})
	t.Run("too early reschedules instead of purging", func(t *testing.T) {
		r := newRig(t)
		u := r.add("u1", "DELETED")
		later := r.clk.Now().Add(48 * time.Hour)
		u.PurgeAfter = &later
		if err := r.purge.Run(t.Context(), purgePayload("u1")); err != nil {
			t.Fatal(err)
		}
		if len(r.st.purged) != 0 || len(r.jobs.enqueued) != 1 || r.jobs.enqueued[0].delay != 48*time.Hour {
			t.Fatalf("purged %v jobs %+v", r.st.purged, r.jobs.enqueued)
		}
	})
	t.Run("a bad payload is permanent, not retried", func(t *testing.T) {
		r := newRig(t)
		if err := r.purge.Run(t.Context(), []byte("{")); !queue.IsPermanent(err) {
			t.Fatalf("got %v", err)
		}
	})
	t.Run("the sweep requeues purges overdue by more than an hour", func(t *testing.T) {
		r := newRig(t)
		old := r.add("old", "DELETED")
		a := r.clk.Now().Add(-2 * time.Hour)
		old.PurgeAfter = &a
		recent := r.add("recent", "DELETED")
		b := r.clk.Now().Add(-10 * time.Minute)
		recent.PurgeAfter = &b
		if err := r.sweep.Run(t.Context(), nil); err != nil {
			t.Fatal(err)
		}
		if len(r.jobs.enqueued) != 1 {
			t.Fatalf("requeued %+v", r.jobs.enqueued)
		}
	})
}
