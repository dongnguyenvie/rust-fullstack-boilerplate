package biz_test

import (
	"context"
	"testing"
	"time"

	"api/module/chats/biz"
)

type countsStore struct {
	biz.Store
	bySender map[string]int
	first    map[string][]string
}

func (s countsStore) MessagesBySender(context.Context, time.Time, time.Time) (map[string]int, error) {
	return s.bySender, nil
}

func (s countsStore) FirstMessageSenders(context.Context, time.Time, time.Time) (map[string][]string, error) {
	return s.first, nil
}

// Every sender counts: there is no demo member to leave out.
func TestAdminCountsCountEveryone(t *testing.T) {
	ctx := context.Background()
	uc := biz.NewAdminCounts(countsStore{
		bySender: map[string]int{"a": 3, "b": 4, "c": 1},
		first:    map[string][]string{"c1": {"a", "b"}, "c2": {"c"}, "c3": {}},
	}, biz.Deps{})
	now := time.Now()
	if n, err := uc.Messages(ctx, now, now); err != nil || n != 8 {
		t.Fatalf("Messages = %d, %v; want 8", n, err)
	}
	if n, err := uc.FirstMessages(ctx, now, now); err != nil || n != 2 {
		t.Fatalf("FirstMessages = %d, %v; want 2 (a conversation with no sender in the window is not counted)", n, err)
	}
}
