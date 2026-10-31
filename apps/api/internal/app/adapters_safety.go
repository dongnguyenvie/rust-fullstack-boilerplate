package app

import (
	"context"
	"errors"
	"time"

	"api/component/uploadprovider"
	chatsport "api/module/chats/port"
	matchesport "api/module/matches/port"
	photosport "api/module/photos/port"
	profilesport "api/module/profiles/port"
	safetybiz "api/module/safety/biz"
	swipesport "api/module/swipes/port"
)

// safetyObjects gives safety the object copy of the upload provider, which the offline runtime
// (cmd/openapi, the checks) does not have: the copy then fails and the evidence keeps the original.
type safetyObjects struct{ uploads uploadprovider.Provider }

func (o safetyObjects) Copy(ctx context.Context, srcKey, dstKey string) error {
	if o.uploads == nil {
		return errors.New("safety: no upload provider")
	}
	return o.uploads.Copy(ctx, srcKey, dstKey)
}

// Safety is built before matches, chats, swipes and profiles (they read its blocks), so these
// adapters read those ports through wiring at call time.

// Snapshot implements safetybiz.Members: the profile text (profiles, the first name from users)
// and every live photo (photos); nil text when the member has no profile (SAF-34).
func (s safetyMembers) Snapshot(ctx context.Context, userID string) (*safetybiz.ProfileText, []safetybiz.SourcePhoto, error) {
	p, err := s.w.profiles.ProfileText(ctx, userID)
	if err != nil || p == nil {
		return nil, nil, err
	}
	text := &safetybiz.ProfileText{Bio: p.Bio, JobTitle: p.JobTitle, Company: p.Company, School: p.School}
	if a, ok, err := s.w.users.Account(ctx, userID); err != nil {
		return nil, nil, err
	} else if ok {
		text.FirstName = a.FirstName
	}
	rows, err := s.photos.LivePhotos(ctx, userID)
	if err != nil {
		return nil, nil, err
	}
	photos := make([]safetybiz.SourcePhoto, len(rows))
	for i, r := range rows {
		photos[i] = safetybiz.SourcePhoto{ID: r.ID, Position: r.Position, ModerationStatus: r.ModerationStatus, Key: r.Key, Bucket: r.Bucket}
	}
	return text, photos, nil
}

// safetyMatches gives safety the matches port: a block or report ends the pair's match (SAF-4),
// past contacts list the ended ones (SAF-13).
type safetyMatches struct{ w *wiring }

func (s safetyMatches) EndBetween(ctx context.Context, a, b, reason, actorID string) error {
	return s.w.matches.EndBetween(ctx, a, b, reason, actorID)
}

func (s safetyMatches) EndedSince(ctx context.Context, userID string, since time.Time, limit int) ([]safetybiz.EndedMatch, error) {
	rows, err := s.w.matches.EndedSince(ctx, userID, since, limit)
	out := make([]safetybiz.EndedMatch, len(rows))
	for i, m := range rows {
		out[i] = safetybiz.EndedMatch{MatchID: m.MatchID, OtherID: m.OtherID, MatchedAt: m.MatchedAt, EndedAt: m.EndedAt}
	}
	return out, err
}

// safetyConversations gives safety the conversations of chats for a report's evidence (SAF-34).
type safetyConversations struct{ w *wiring }

func (s safetyConversations) Shared(ctx context.Context, conversationID, a, b string) (bool, error) {
	c, ok, err := s.w.chats.Conversation(ctx, conversationID)
	if err != nil || !ok {
		return false, err
	}
	var hasA, hasB bool
	for _, id := range c.MemberIDs {
		hasA, hasB = hasA || id == a, hasB || id == b
	}
	return hasA && hasB, nil
}

func (s safetyConversations) OfPair(ctx context.Context, a, b string) (string, error) {
	return s.w.chats.OfPair(ctx, a, b)
}

func (s safetyConversations) Last(ctx context.Context, conversationID string, limit int) ([]safetybiz.ChatMessage, bool, error) {
	_, exists, err := s.w.chats.Conversation(ctx, conversationID)
	if err != nil {
		return nil, false, err
	}
	rows, err := s.w.chats.LastMessages(ctx, conversationID, limit)
	out := make([]safetybiz.ChatMessage, len(rows))
	for i, m := range rows {
		out[i] = safetybiz.ChatMessage{
			ID: m.ID, SenderID: m.SenderID, Kind: m.Kind, Text: m.Text, CreatedAt: m.CreatedAt,
			PhotoStatus: m.PhotoStatus, PhotoKey: m.PhotoKey, PhotoBucket: m.PhotoBucket, GifURL: m.GifURL,
			VoiceKey: m.VoiceKey, VoiceBucket: m.VoiceBucket, VoiceDurationMs: m.VoiceDurationMs, UnsentAt: m.UnsentAt,
		}
	}
	return out, exists, err
}

// safetySwipes gives safety the swipe statistics of swipes (SAF-26).
type safetySwipes struct{ w *wiring }

func (s safetySwipes) LikeStats(ctx context.Context, userID string, window int) (safetybiz.LikeStats, error) {
	total, likes, err := s.w.swipes.LikeStats(ctx, userID, window)
	return safetybiz.LikeStats{Total: total, Likes: likes}, err
}

func (s safetySwipes) SwipersSince(ctx context.Context, since time.Time) ([]string, error) {
	return s.w.swipes.SwipersSince(ctx, since)
}

// The late-bound ports safety reads.
type safetyPorts struct {
	matches  *matchesport.Adapter
	chats    chatsport.Chats
	swipes   *swipesport.Reads
	profiles *profilesport.Adapter
}

// photosLive is the photos read of Snapshot.
type photosLive interface {
	LivePhotos(ctx context.Context, userID string) ([]photosport.SourcePhoto, error)
}
