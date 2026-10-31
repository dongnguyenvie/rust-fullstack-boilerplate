package biz_test

import (
	"context"
	"errors"
	"testing"
	"time"

	"api/internal/enum"
	chatsport "api/module/chats/port"
	"api/module/notifications/biz"
	"api/module/notifications/model"
	usersport "api/module/users/port"
)

type accounts map[string]usersport.Account

func (a accounts) Account(_ context.Context, id string) (usersport.Account, bool, error) {
	acc, ok := a[id]
	return acc, ok, nil
}

type blocked map[string]bool

func (b blocked) BlockedAmong(_ context.Context, _ string, ids []string) (map[string]bool, error) {
	out := map[string]bool{}
	for _, id := range ids {
		out[id] = b[id]
	}
	return out, nil
}

type chats struct {
	conv    map[string]chatsport.Conversation
	viewing bool
	unread  int
	err     error
}

func (c chats) Conversation(_ context.Context, id string) (chatsport.Conversation, bool, error) {
	conv, ok := c.conv[id]
	return conv, ok, nil
}

func (c chats) IsViewing(context.Context, string, string) bool { return c.viewing }

func (c chats) UnreadMessages(context.Context, string) (int, error) { return c.unread, c.err }

func name(s string) *string { return &s }

type gateCase struct {
	accounts accounts
	blocked  blocked
	chats    chats
}

func baseCase() gateCase {
	return gateCase{
		accounts: accounts{
			"me":  {ID: "me", Status: string(enum.MemberStatusActive), Locale: "vi"},
			"bob": {ID: "bob", Status: string(enum.MemberStatusActive), FirstName: name("Bob"), Locale: "en"},
		},
		blocked: blocked{},
		chats:   chats{conv: map[string]chatsport.Conversation{"c1": {ID: "c1", MemberIDs: []string{"me", "bob"}}}},
	}
}

func (g gateCase) allow(t *testing.T) (model.PushContext, bool) {
	t.Helper()
	gate := biz.NewPushGate(biz.Deps{Accounts: g.accounts, Blocks: g.blocked, Chats: g.chats})
	pc, ok, err := gate.Allow(context.Background(), model.PushJob{
		Type: enum.NotificationTypeNewMessage, RecipientID: "me", ActorID: "bob", ConversationID: "c1",
	})
	if err != nil {
		t.Fatal(err)
	}
	return pc, ok
}

func TestPushGateAllow(t *testing.T) {
	t.Run("an open conversation of an active pair is pushed with the sender name and recipient locale", func(t *testing.T) {
		pc, ok := baseCase().allow(t)
		if !ok || pc.ActorName != "Bob" || pc.RecipientLocale != "vi" {
			t.Fatalf("ok = %v, context = %+v", ok, pc)
		}
	})

	for name, mutate := range map[string]func(*gateCase){
		"blocked pair": func(g *gateCase) { g.blocked["bob"] = true },
		"conversation closed": func(g *gateCase) {
			now := time.Now()
			g.chats.conv["c1"] = chatsport.Conversation{ID: "c1", ClosedAt: &now}
		},
		"conversation missing":    func(g *gateCase) { delete(g.chats.conv, "c1") },
		"recipient is viewing it": func(g *gateCase) { g.chats.viewing = true },
		"sender suspended": func(g *gateCase) {
			a := g.accounts["bob"]
			a.Status = string(enum.MemberStatusSuspended)
			g.accounts["bob"] = a
		},
		"sender banned": func(g *gateCase) {
			a := g.accounts["bob"]
			a.Status = string(enum.MemberStatusBanned)
			g.accounts["bob"] = a
		},
		"sender purged": func(g *gateCase) { a := g.accounts["bob"]; a.Purged = true; g.accounts["bob"] = a },
		"recipient banned": func(g *gateCase) {
			a := g.accounts["me"]
			a.Status = string(enum.MemberStatusBanned)
			g.accounts["me"] = a
		},
		"recipient unknown": func(g *gateCase) { delete(g.accounts, "me") },
	} {
		t.Run("dropped: "+name, func(t *testing.T) {
			g := baseCase()
			mutate(&g)
			if _, ok := g.allow(t); ok {
				t.Fatal("the push was allowed")
			}
		})
	}

	t.Run("hidden and paused senders and recipients still push (quiet rule 3)", func(t *testing.T) {
		for _, st := range []enum.MemberStatus{enum.MemberStatusHidden, enum.MemberStatusPaused} {
			g := baseCase()
			a := g.accounts["bob"]
			a.Status = string(st)
			g.accounts["bob"] = a
			if _, ok := g.allow(t); !ok {
				t.Fatalf("sender %s was dropped", st)
			}
		}
	})

	t.Run("only new_message is a valid type", func(t *testing.T) {
		g := baseCase()
		gate := biz.NewPushGate(biz.Deps{Accounts: g.accounts, Blocks: g.blocked, Chats: g.chats})
		_, ok, err := gate.Allow(context.Background(), model.PushJob{Type: "other", RecipientID: "me", ActorID: "bob", ConversationID: "c1"})
		if err != nil || ok {
			t.Fatalf("ok = %v, err = %v", ok, err)
		}
	})
}

func TestPushGateBadge(t *testing.T) {
	g := biz.NewPushGate(biz.Deps{Chats: chats{unread: 4}})
	if n := g.Badge(context.Background(), "me"); n == nil || *n != 4 {
		t.Fatalf("badge = %v, want 4", n)
	}
	g = biz.NewPushGate(biz.Deps{Chats: chats{err: errors.New("down")}})
	if n := g.Badge(context.Background(), "me"); n != nil {
		t.Fatalf("badge = %d on a read error, want none", *n)
	}
}
