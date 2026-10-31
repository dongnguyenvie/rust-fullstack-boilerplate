package biz

import (
	"context"
	"time"

	"api/module/chats/model"
)

// PublicProfile is the other member of a conversation as the viewer sees it.
// TODO(BP-1.5): the member card of the conversation gate (users), the profiles module is gone.
type PublicProfile struct {
	UserID    string  `json:"userId" format:"uuid"`
	FirstName *string `json:"firstName"`
}

// Profiles returns the public cards of members as viewerID may see them; a member not visible
// right now is missing from the map.
type Profiles interface {
	PublicProfiles(ctx context.Context, viewerID string, userIDs []string) (map[string]PublicProfile, error)
}

// VideoCallSettings are the two video call switches of a conversation (CHA-101).
type VideoCallSettings struct {
	Mine   bool
	Theirs bool
	// Unlocked is both on: the call button shows (CHA-100).
	Unlocked bool
}

func videoCallSettings(me, other model.Member) VideoCallSettings {
	return VideoCallSettings{Mine: me.VideoCallsEnabled, Theirs: other.VideoCallsEnabled, Unlocked: me.VideoCallsEnabled && other.VideoCallsEnabled}
}

// ConversationView is one conversation in the list or the chat header.
type ConversationView struct {
	ID          string
	MatchID     string
	OtherUserID string
	// Other is nil when the other member is not visible right now (MAT-23).
	Other         *PublicProfile
	LastMessage   *MessageView
	LastMessageAt *time.Time
	UnreadCount   int
	// OtherLastReadMessageID is the other member's read position, for read ticks (CHA-17).
	OtherLastReadMessageID *string
	VideoCalls             VideoCallSettings
	CreatedAt              time.Time
}

// conversations are the rows as userID sees them; a conversation whose match ended, whose other
// member is not open or is blocked is left out.
func (r reader) conversations(ctx context.Context, userID string, rows []ConversationRow) ([]ConversationView, error) {
	if len(rows) == 0 {
		return []ConversationView{}, nil
	}
	type pairRow struct {
		row       ConversationRow
		me, other model.Member
	}
	pairs := make([]pairRow, 0, len(rows))
	var otherIDs, lastIDs, matchIDs, convIDs []string
	for _, row := range rows {
		me, other, ok := pair(row.Members, userID)
		if !ok {
			continue
		}
		pairs = append(pairs, pairRow{row: row, me: me, other: other})
		otherIDs = append(otherIDs, other.UserID)
		matchIDs = append(matchIDs, row.Conversation.MatchID)
		convIDs = append(convIDs, row.Conversation.ID)
		if row.Conversation.LastMessageID != nil {
			lastIDs = append(lastIDs, *row.Conversation.LastMessageID)
		}
	}
	matches, err := r.d.Matches.MatchesByID(ctx, matchIDs)
	if err != nil {
		return nil, err
	}
	blocked, err := r.d.Blocks.BlockedAmong(ctx, userID, otherIDs)
	if err != nil {
		return nil, err
	}
	open, err := r.open(ctx, otherIDs)
	if err != nil {
		return nil, err
	}
	profiles, err := r.d.Profiles.PublicProfiles(ctx, userID, otherIDs)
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
		if m, ok := matches[c.MatchID]; (ok && !m.Active) || !open[p.other.UserID] || blocked[p.other.UserID] {
			continue
		}
		conv := ConversationView{
			ID: c.ID, MatchID: c.MatchID, OtherUserID: p.other.UserID,
			LastMessageAt: c.LastMessageAt, UnreadCount: unreadBy[c.ID], OtherLastReadMessageID: p.other.LastReadMessageID,
			VideoCalls: videoCallSettings(p.me, p.other), CreatedAt: c.CreatedAt,
		}
		if card, ok := profiles[p.other.UserID]; ok {
			conv.Other = &card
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
