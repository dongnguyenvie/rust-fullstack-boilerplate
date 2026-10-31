package biz

import (
	"context"

	"api/module/chats/port"
)

// Port is the chats module for other modules.
type Port struct{ s *Service }

var _ port.Chats = Port{}

// Port returns the module's port.
func (s *Service) Port() Port { return Port{s: s} }

// ResolvePhoto implements port.Chats.
func (p Port) ResolvePhoto(ctx context.Context, messageID string, approved bool) error {
	return p.s.ResolvePhoto(ctx, messageID, approved)
}

// IsViewing implements port.Chats.
func (p Port) IsViewing(ctx context.Context, userID, conversationID string) bool {
	return p.s.IsViewing(ctx, userID, conversationID)
}

// UnreadMessages implements port.Chats.
func (p Port) UnreadMessages(ctx context.Context, userID string) (int, error) {
	sum, err := p.s.UnreadSummary(ctx, userID)
	return sum.Messages, err
}

// CallRinging implements port.Chats.
func (p Port) CallRinging(ctx context.Context, callID string) (bool, error) {
	return p.s.CallRinging(ctx, callID)
}

// MatchSummary implements port.Chats.
func (p Port) MatchSummary(ctx context.Context, userID, matchID string) (port.MatchSummary, error) {
	sum, err := p.s.MatchSummary(ctx, userID, matchID)
	if err != nil {
		return port.MatchSummary{}, err
	}
	out := port.MatchSummary{ConversationID: sum.ConversationID, UnreadCount: sum.UnreadCount}
	if m := sum.LastMessage; m != nil {
		out.LastMessage = &port.LastMessage{ID: m.ID, SenderID: m.SenderID, Kind: string(m.Kind), Text: m.Text, Mine: m.Mine, CreatedAt: m.CreatedAt}
	}
	return out, nil
}
