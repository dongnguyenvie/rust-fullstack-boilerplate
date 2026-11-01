package biz

import (
	"context"
	"time"
)

// ChatStats is the chat activity of a member for the admin console.
type ChatStats struct {
	MessagesSent        int
	OpenConversations   int
	ClosedConversations int
}

// AdminCountsStore is what the admin counts need from storage.
type AdminCountsStore interface {
	// MessagesBySender counts the messages created in [start, end), per sender.
	MessagesBySender(ctx context.Context, start, end time.Time) (map[string]int, error)
	// FirstMessageSenders are, per conversation whose first message is in [start, end), the
	// senders of its messages in that window.
	FirstMessageSenders(ctx context.Context, start, end time.Time) (map[string][]string, error)
	// ChatStats is the chat activity of a member.
	ChatStats(ctx context.Context, userID string) (ChatStats, error)
}

// AdminCounts are the chats numbers of the admin console: the MESSAGES and FIRST_MESSAGES
// metrics (ADM-40) and the "chat" section of a member's page.
type AdminCounts struct {
	store AdminCountsStore
	d     Deps
}

// NewAdminCounts returns the counts.
func NewAdminCounts(store AdminCountsStore, d Deps) *AdminCounts {
	return &AdminCounts{store: store, d: d}
}

// Messages counts the messages created in [start, end).
func (u *AdminCounts) Messages(ctx context.Context, start, end time.Time) (int, error) {
	counts, err := u.store.MessagesBySender(ctx, start, end)
	if err != nil {
		return 0, err
	}
	n := 0
	for _, c := range counts {
		n += c
	}
	return n, nil
}

// FirstMessages counts the conversations whose first message is in [start, end).
func (u *AdminCounts) FirstMessages(ctx context.Context, start, end time.Time) (int, error) {
	convs, err := u.store.FirstMessageSenders(ctx, start, end)
	if err != nil {
		return 0, err
	}
	n := 0
	for _, ss := range convs {
		if len(ss) > 0 {
			n++
		}
	}
	return n, nil
}

// Stats is the "chat" section of a member's page.
func (u *AdminCounts) Stats(ctx context.Context, userID string) (ChatStats, error) {
	return u.store.ChatStats(ctx, userID)
}
