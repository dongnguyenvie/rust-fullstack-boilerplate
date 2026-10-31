package port

import (
	"context"

	"api/module/chats/biz"
	"api/module/chats/model"
)

// SafetyReads answers the safety module's conversation reads (SAF-34).
type SafetyReads struct{ r *biz.SafetyReads }

// NewSafetyReads wraps the reads.
func NewSafetyReads(r *biz.SafetyReads) *SafetyReads { return &SafetyReads{r: r} }

// Shared reports a conversation both members belong to.
func (s *SafetyReads) Shared(ctx context.Context, conversationID, a, b string) (bool, error) {
	return s.r.Shared(ctx, conversationID, a, b)
}

// OfPair is the conversation of the pair's match, "" when there is none.
func (s *SafetyReads) OfPair(ctx context.Context, a, b string) (string, error) {
	return s.r.OfPair(ctx, a, b)
}

// Last is the last limit messages of the conversation, oldest first; exists false when the
// conversation is gone.
func (s *SafetyReads) Last(ctx context.Context, conversationID string, limit int) ([]EvidenceMessage, bool, error) {
	rows, exists, err := s.r.Last(ctx, conversationID, limit)
	return evidenceOf(rows), exists, err
}

// evidenceOf maps messages to their evidence copy.
func evidenceOf(rows []model.Message) []EvidenceMessage {
	out := make([]EvidenceMessage, len(rows))
	for i, m := range rows {
		e := EvidenceMessage{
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
	return out
}
