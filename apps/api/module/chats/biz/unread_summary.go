package biz

import "context"

// UnreadCounts are the tab badges (CHA-20).
type UnreadCounts struct {
	// Conversations are the open conversations with at least one unread message.
	Conversations int
	// Messages are the unread messages across open conversations (the client shows 99+).
	Messages int
}

// UnreadSummaryStore is what the badges need from storage.
type UnreadSummaryStore interface {
	ReaderStore
}

// UnreadSummary is CHA-20: the tab badges, and the NTF-5 push badge (the port's
// UnreadMessages). Blocked senders drop out.
type UnreadSummary struct {
	reader reader
	d      Deps
}

// NewUnreadSummary returns the use case.
func NewUnreadSummary(store UnreadSummaryStore, d Deps) *UnreadSummary {
	return &UnreadSummary{reader: newReader(store, d), d: d}
}

// Run counts the member's unread messages and conversations.
func (u *UnreadSummary) Run(ctx context.Context, userID string) (UnreadCounts, error) {
	rows, err := u.reader.unread(ctx, userID, nil)
	if err != nil || len(rows) == 0 {
		return UnreadCounts{}, err
	}
	senders := make([]string, len(rows))
	for i, r := range rows {
		senders[i] = r.SenderID
	}
	blocked, err := u.d.Blocks.BlockedAmong(ctx, userID, senders)
	if err != nil {
		return UnreadCounts{}, err
	}
	out := UnreadCounts{}
	seen := map[string]bool{}
	for _, r := range rows {
		if blocked[r.SenderID] {
			continue
		}
		out.Messages += r.Unread
		if !seen[r.ConversationID] {
			seen[r.ConversationID] = true
			out.Conversations++
		}
	}
	return out, nil
}
