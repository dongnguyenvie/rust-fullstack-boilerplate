package biz

import (
	"context"

	"api/module/chats/model"
	"api/module/chats/port"
)

type portStore interface {
	// ConversationOfPair is the conversation of the pair's match, "" when there is none.
	ConversationOfPair(ctx context.Context, a, b string) (string, error)
	// LastMessages is the last limit messages of the conversation, oldest first, deleted and
	// unsent ones included.
	LastMessages(ctx context.Context, conversationID string, limit int) ([]model.Message, error)
}

// Conversation implements port.Chats.
func (p Port) Conversation(ctx context.Context, conversationID string) (port.Conversation, bool, error) {
	c, members, ok, err := p.s.store.Conversation(ctx, conversationID)
	if err != nil || !ok {
		return port.Conversation{}, false, err
	}
	out := port.Conversation{ID: c.ID, MatchID: c.MatchID, ClosedAt: c.ClosedAt, MemberIDs: make([]string, len(members))}
	for i, m := range members {
		out.MemberIDs[i] = m.UserID
	}
	return out, true, nil
}

// OfPair implements port.Chats.
func (p Port) OfPair(ctx context.Context, a, b string) (string, error) {
	return p.s.store.ConversationOfPair(ctx, a, b)
}

// LastMessages implements port.Chats.
func (p Port) LastMessages(ctx context.Context, conversationID string, limit int) ([]port.EvidenceMessage, error) {
	rows, err := p.s.store.LastMessages(ctx, conversationID, limit)
	out := make([]port.EvidenceMessage, len(rows))
	for i, m := range rows {
		e := port.EvidenceMessage{
			ID: m.ID, SenderID: m.SenderID, Kind: string(m.Kind), Text: m.Text, CreatedAt: m.CreatedAt,
			PhotoKey: m.PhotoKey, PhotoBucket: m.PhotoBucket, GifURL: m.GifURL,
			VoiceKey: m.VoiceKey, VoiceBucket: m.VoiceBucket, VoiceDurationMs: m.VoiceDurationMs, UnsentAt: m.UnsentAt,
		}
		if m.PhotoStatus != nil {
			st := string(*m.PhotoStatus)
			e.PhotoStatus = &st
		}
		out[i] = e
	}
	return out, err
}
