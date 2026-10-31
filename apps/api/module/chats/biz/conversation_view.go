package biz

import (
	"context"
	"slices"
	"time"

	"api/module/chats/model"
)

// MemberSummary is the other member of a conversation as the viewer sees it (chat.md API): id
// and name from users, photoUrl from the first gallery photo (photos, PHO-12; null without one).
type MemberSummary struct {
	ID       string  `json:"id" format:"uuid"`
	Name     *string `json:"name"`
	PhotoURL *string `json:"photoUrl"`
}

// ConversationView is one conversation in the list or the chat header.
type ConversationView struct {
	ID          string
	OtherUserID string
	// Other is the other member's card.
	Other         *MemberSummary
	LastMessage   *MessageView
	LastMessageAt *time.Time
	UnreadCount   int
	// OtherLastReadMessageID is the other member's read position, for read ticks (CHA-17).
	OtherLastReadMessageID *string
	CreatedAt              time.Time
}

// conversations are the rows as userID sees them; a conversation whose other member is not open
// or is blocked is left out (CHA-25).
func (r reader) conversations(ctx context.Context, userID string, rows []ConversationRow) ([]ConversationView, error) {
	if len(rows) == 0 {
		return []ConversationView{}, nil
	}
	type pairRow struct {
		row   ConversationRow
		other model.Member
	}
	pairs := make([]pairRow, 0, len(rows))
	var otherIDs, lastIDs, convIDs []string
	for _, row := range rows {
		_, other, ok := pair(row.Members, userID)
		if !ok {
			continue
		}
		pairs = append(pairs, pairRow{row: row, other: other})
		otherIDs = append(otherIDs, other.UserID)
		convIDs = append(convIDs, row.Conversation.ID)
		if row.Conversation.LastMessageID != nil {
			lastIDs = append(lastIDs, *row.Conversation.LastMessageID)
		}
	}
	blocked, err := r.d.Blocks.BlockedAmong(ctx, userID, otherIDs)
	if err != nil {
		return nil, err
	}
	cards, err := r.d.Members.ChatMembers(ctx, otherIDs)
	if err != nil {
		return nil, err
	}
	photos, err := r.d.Photos.FirstPhotos(ctx, otherIDs)
	if err != nil {
		return nil, err
	}
	lasts, err := r.store.MessagesByID(ctx, lastIDs)
	if err != nil {
		return nil, err
	}
	unread, err := r.unread(ctx, userID, convIDs)
	if err != nil {
		return nil, err
	}
	unreadBy := map[string]int{}
	for _, u := range unread {
		unreadBy[u.ConversationID] += u.Unread
	}

	out := make([]ConversationView, 0, len(pairs))
	for _, p := range pairs {
		c := p.row.Conversation
		card, ok := cards[p.other.UserID]
		if !ok || !slices.Contains(model.OpenStatuses, card.Status) || blocked[p.other.UserID] {
			continue
		}
		conv := ConversationView{
			ID: c.ID, OtherUserID: p.other.UserID, Other: &MemberSummary{ID: p.other.UserID, Name: card.FirstName, PhotoURL: photoURL(photos, p.other.UserID)},
			LastMessageAt: c.LastMessageAt, UnreadCount: unreadBy[c.ID], OtherLastReadMessageID: p.other.LastReadMessageID,
			CreatedAt: c.CreatedAt,
		}
		if c.LastMessageID != nil {
			if m, ok := lasts[*c.LastMessageID]; ok {
				conv.LastMessage = ptr(r.message(ctx, m, userID, p.other.LastReadMessageID))
			}
		}
		out = append(out, conv)
	}
	return out, nil
}

func photoURL(photos map[string]string, userID string) *string {
	if u, ok := photos[userID]; ok {
		return &u
	}
	return nil
}
