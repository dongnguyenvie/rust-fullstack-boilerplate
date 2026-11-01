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
	"api/component/observability"
	"api/component/ratelimit"
	"api/internal/enum"
	"api/module/chats/biz"
	"api/module/chats/model"
	usersport "api/module/users/port"
)

const (
	alice = "u-alice"
	bob   = "u-bob"
)

// chatStore is the in-memory chats storage: conversations by pair, messages by id.
type chatStore struct {
	biz.Store
	mu       sync.Mutex
	rows     map[string]*biz.ConversationRow
	byPair   map[string]string
	messages map[string]model.Message
	opened   int
}

func newChatStore() *chatStore {
	return &chatStore{rows: map[string]*biz.ConversationRow{}, byPair: map[string]string{}, messages: map[string]model.Message{}}
}

func (s *chatStore) InTx(ctx context.Context, fn func(context.Context) error) error { return fn(ctx) }

func (s *chatStore) OpenForPair(_ context.Context, id, low, high string, now time.Time) (string, bool, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if existing, ok := s.byPair[low+"|"+high]; ok {
		return existing, false, nil
	}
	s.byPair[low+"|"+high] = id
	s.rows[id] = &biz.ConversationRow{
		Conversation: model.Conversation{ID: id, UserLowID: low, UserHighID: high, CreatedAt: now},
		Members:      []model.Member{{ConversationID: id, UserID: low}, {ConversationID: id, UserID: high}},
	}
	s.opened++
	return id, true, nil
}

func (s *chatStore) Conversation(_ context.Context, id string) (*biz.ConversationRow, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if r := s.rows[id]; r != nil {
		c := *r
		return &c, nil
	}
	return nil, nil
}

func (s *chatStore) MessagesByID(context.Context, []string) (map[string]model.Message, error) {
	return map[string]model.Message{}, nil
}

func (s *chatStore) UnreadRows(context.Context, string, []string) ([]biz.UnreadRow, error) {
	return nil, nil
}

func (s *chatStore) MessageByClientID(context.Context, string, string) (*model.Message, error) {
	return nil, nil
}

func (s *chatStore) CreateMessage(_ context.Context, m model.Message, _ bool) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.messages[m.ID] = m
	return nil
}

type members map[string]enum.MemberStatus

func (m members) ChatMembers(_ context.Context, ids []string) (map[string]usersport.ChatMember, error) {
	out := map[string]usersport.ChatMember{}
	for _, id := range ids {
		if st, ok := m[id]; ok {
			out[id] = usersport.ChatMember{Status: st, Locale: "en"}
		}
	}
	return out, nil
}

type blocks map[string]bool // "a|b" in either order

func (b blocks) BlockedAmong(_ context.Context, userID string, others []string) (map[string]bool, error) {
	out := map[string]bool{}
	for _, o := range others {
		out[o] = b[userID+"|"+o] || b[o+"|"+userID]
	}
	return out, nil
}

type photos struct{}

func (photos) FirstPhotos(context.Context, []string) (map[string]string, error) {
	return map[string]string{}, nil
}

// defaultGate is the binding of internal/app/adapters_chats.go: allowed unless either blocked the other.
type defaultGate struct{ blocks biz.Blocks }

func (g defaultGate) CanMessage(ctx context.Context, from, to string) (bool, error) {
	m, err := g.blocks.BlockedAmong(ctx, from, []string{to})
	return !m[to], err
}

type gateFunc func(ctx context.Context, from, to string) (bool, error)

func (f gateFunc) CanMessage(ctx context.Context, from, to string) (bool, error) {
	return f(ctx, from, to)
}

type recorder struct {
	mu     sync.Mutex
	topics []string
}

func (r *recorder) Publish(_ context.Context, topic string, _ any) error {
	r.mu.Lock()
	defer r.mu.Unlock()
	r.topics = append(r.topics, topic)
	return nil
}

func (r *recorder) count(topic string) int {
	r.mu.Lock()
	defer r.mu.Unlock()
	n := 0
	for _, t := range r.topics {
		if t == topic {
			n++
		}
	}
	return n
}

// counter allows limit hits per key, then refuses with a retry delay.
type counter struct {
	mu    sync.Mutex
	limit int
	hits  map[string]int
}

func (c *counter) Allow(_ context.Context, key string, rule ratelimit.Rule) (ratelimit.Result, error) {
	c.mu.Lock()
	defer c.mu.Unlock()
	c.hits[key]++
	if c.hits[key] > rule.Limit {
		return ratelimit.Result{RetryAfter: 90 * time.Second}, nil
	}
	return ratelimit.Result{Allowed: true}, nil
}

type announcer struct{ biz.Announcer }

func (announcer) MessageAdded(context.Context, string, biz.MessageView) {}

type fixture struct {
	store  *chatStore
	events *recorder
	d      biz.Deps
}

func newFixture(m members, b blocks) *fixture {
	f := &fixture{store: newChatStore(), events: &recorder{}}
	f.d = biz.Deps{
		Clock:     clock.NewFixed(time.Date(2026, 11, 1, 9, 0, 0, 0, time.UTC)),
		Log:       slog.New(slog.NewTextHandler(io.Discard, nil)),
		Events:    f.events,
		Analytics: observability.NoopAnalytics{},
		RateLimit: &counter{hits: map[string]int{}},
		Announce:  announcer{},
		Blocks:    b,
		Members:   m,
		Photos:    photos{},
		Gate:      defaultGate{blocks: b},
	}
	return f
}

func code(t *testing.T, err error) string {
	t.Helper()
	var ae *apperror.Error
	if !errors.As(err, &ae) {
		t.Fatalf("want an apperror, got %v", err)
	}
	return ae.Code
}

func twoActive() members {
	return members{alice: enum.MemberStatusActive, bob: enum.MemberStatusActive}
}

func TestCreateConversation(t *testing.T) {
	ctx := context.Background()

	t.Run("opens for an allowed pair and publishes the event once", func(t *testing.T) {
		f := newFixture(twoActive(), blocks{})
		uc := biz.NewCreateConversation(f.store, f.d)
		first, err := uc.Run(ctx, alice, bob)
		if err != nil {
			t.Fatal(err)
		}
		if first.OtherUserID != bob {
			t.Fatalf("other = %q, want %q", first.OtherUserID, bob)
		}
		if got := f.events.count(model.TopicChatConversationOpened); got != 1 {
			t.Fatalf("opened events = %d, want 1", got)
		}
		// the other member calls: the same conversation, no second event
		again, err := uc.Run(ctx, bob, alice)
		if err != nil {
			t.Fatal(err)
		}
		if again.ID != first.ID || again.OtherUserID != alice {
			t.Fatalf("second call = %+v, want conversation %s seen from bob", again, first.ID)
		}
		if got := f.events.count(model.TopicChatConversationOpened); got != 1 {
			t.Fatalf("opened events = %d after the existing one was returned, want 1", got)
		}
	})

	t.Run("oneself is INVALID_TARGET", func(t *testing.T) {
		f := newFixture(twoActive(), blocks{})
		_, err := biz.NewCreateConversation(f.store, f.d).Run(ctx, alice, alice)
		if code(t, err) != apperror.CodeInvalidTarget {
			t.Fatalf("err = %v", err)
		}
	})

	t.Run("an unknown or not active member is NOT_FOUND", func(t *testing.T) {
		for name, m := range map[string]members{
			"unknown":    {alice: enum.MemberStatusActive},
			"suspended":  {alice: enum.MemberStatusActive, bob: enum.MemberStatusSuspended},
			"paused":     {alice: enum.MemberStatusActive, bob: enum.MemberStatusPaused},
			"caller out": {alice: enum.MemberStatusSuspended, bob: enum.MemberStatusActive},
		} {
			f := newFixture(m, blocks{})
			_, err := biz.NewCreateConversation(f.store, f.d).Run(ctx, alice, bob)
			if code(t, err) != apperror.CodeNotFound {
				t.Fatalf("%s: err = %v", name, err)
			}
		}
	})

	t.Run("a refusing gate is CHAT_NOT_ALLOWED, also for an existing pair (CHA-125)", func(t *testing.T) {
		f := newFixture(twoActive(), blocks{})
		uc := biz.NewCreateConversation(f.store, f.d)
		if _, err := uc.Run(ctx, alice, bob); err != nil {
			t.Fatal(err)
		}
		f.d.Gate = gateFunc(func(context.Context, string, string) (bool, error) { return false, nil })
		_, err := biz.NewCreateConversation(f.store, f.d).Run(ctx, alice, bob)
		if code(t, err) != apperror.CodeChatNotAllowed {
			t.Fatalf("err = %v", err)
		}
	})

	t.Run("the default gate refuses a blocked pair in both directions", func(t *testing.T) {
		for _, key := range []string{alice + "|" + bob, bob + "|" + alice} {
			f := newFixture(twoActive(), blocks{key: true})
			_, err := biz.NewCreateConversation(f.store, f.d).Run(ctx, alice, bob)
			if code(t, err) != apperror.CodeChatNotAllowed {
				t.Fatalf("block %s: err = %v", key, err)
			}
			if f.store.opened != 0 {
				t.Fatalf("block %s: a conversation was opened", key)
			}
		}
	})

	t.Run("the 31st call within an hour is RATE_LIMITED (CHA-126)", func(t *testing.T) {
		f := newFixture(twoActive(), blocks{})
		uc := biz.NewCreateConversation(f.store, f.d)
		for i := range model.ConversationsPerHour {
			if _, err := uc.Run(ctx, alice, bob); err != nil {
				t.Fatalf("call %d: %v", i+1, err)
			}
		}
		_, err := uc.Run(ctx, alice, bob)
		if code(t, err) != apperror.CodeRateLimited {
			t.Fatalf("err = %v", err)
		}
		var ae *apperror.Error
		errors.As(err, &ae)
		if ae.Extra["retryAfterSeconds"] != 90 {
			t.Fatalf("retryAfterSeconds = %v, want 90", ae.Extra["retryAfterSeconds"])
		}
	})

	t.Run("concurrent calls return one conversation", func(t *testing.T) {
		f := newFixture(twoActive(), blocks{})
		uc := biz.NewCreateConversation(f.store, f.d)
		const n = 8
		idsCh := make(chan string, n)
		var wg sync.WaitGroup
		for range n {
			wg.Add(1)
			go func() {
				defer wg.Done()
				v, err := uc.Run(ctx, alice, bob)
				if err != nil {
					t.Error(err)
					return
				}
				idsCh <- v.ID
			}()
		}
		wg.Wait()
		close(idsCh)
		seen := map[string]bool{}
		for id := range idsCh {
			seen[id] = true
		}
		if len(seen) != 1 || f.store.opened != 1 {
			t.Fatalf("conversations = %v, opened = %d, want exactly one", seen, f.store.opened)
		}
		if got := f.events.count(model.TopicChatConversationOpened); got != 1 {
			t.Fatalf("opened events = %d, want 1", got)
		}
	})
}

func TestSendMessageNoGate(t *testing.T) {
	ctx := context.Background()
	f := newFixture(twoActive(), blocks{})
	conv, err := biz.NewCreateConversation(f.store, f.d).Run(ctx, alice, bob)
	if err != nil {
		t.Fatal(err)
	}
	asked := 0
	f.d.Gate = gateFunc(func(context.Context, string, string) (bool, error) { asked++; return false, nil })

	v, err := biz.NewSendMessage(f.store, f.d).Run(ctx, alice, biz.SendInput{ConversationID: conv.ID, ClientMessageID: "c1", Text: "hello"})
	if err != nil {
		t.Fatalf("send in an open conversation: %v", err)
	}
	if v.Text == nil || *v.Text != "hello" {
		t.Fatalf("message = %+v", v)
	}
	if asked != 0 {
		t.Fatalf("the gate was asked %d times on a send, want 0 (CHA-125)", asked)
	}
	if got := f.events.count(model.TopicMessageSent); got != 1 {
		t.Fatalf("messageSent events = %d, want 1", got)
	}

	// a blocked pair's conversation is NOT_FOUND to a send
	f.d.Blocks = blocks{alice + "|" + bob: true}
	_, err = biz.NewSendMessage(f.store, f.d).Run(ctx, bob, biz.SendInput{ConversationID: conv.ID, ClientMessageID: "c2", Text: "hi"})
	if code(t, err) != apperror.CodeNotFound {
		t.Fatalf("send in a blocked pair: %v", err)
	}
}
