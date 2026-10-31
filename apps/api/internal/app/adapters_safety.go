package app

import (
	"context"
	"errors"
	"time"

	"api/component/uploadprovider"
	"api/internal/enum"
	chatsport "api/module/chats/port"
	photosport "api/module/photos/port"
	safetybiz "api/module/safety/biz"
	usersport "api/module/users/port"
)

// safetyLate holds the port safety is built before: chats takes safety's blocks (safety ↔ chats).
// modules.go sets it once chats is built, and every call happens after startup.
type safetyLate struct {
	chats *chatsport.SafetyReads
}

// safetyMembers gives safety the member reads of users, profiles and photos.
type safetyMembers struct {
	members usersport.Members
	reads   usersport.SafetyReads
	photos  *photosport.Adapter
	late    *safetyLate
}

func (s safetyMembers) Exists(ctx context.Context, userID string) (bool, error) {
	return s.reads.Exists(ctx, userID)
}

func (s safetyMembers) Status(ctx context.Context, userID string) (enum.MemberStatus, bool, error) {
	a, ok, err := s.members.Account(ctx, userID)
	return enum.MemberStatus(a.Status), ok, err
}

func (s safetyMembers) TransitionStatus(ctx context.Context, userID string, from, to enum.MemberStatus) (bool, error) {
	return s.members.TransitionStatus(ctx, userID, string(from), string(to))
}

// Cards are the first name (users) and the main photo, the first visible one (photos), of the
// members users still shows.
func (s safetyMembers) Cards(ctx context.Context, _ string, userIDs []string) (map[string]safetybiz.Card, error) {
	rows, err := s.reads.Shown(ctx, userIDs)
	if err != nil {
		return nil, err
	}
	ids := make([]string, len(rows))
	for i, a := range rows {
		ids[i] = a.ID
	}
	photos, err := s.photos.VisiblePhotos(ctx, ids)
	if err != nil {
		return nil, err
	}
	out := make(map[string]safetybiz.Card, len(rows))
	for _, a := range rows {
		card := safetybiz.Card{UserID: a.ID}
		if a.FirstName != nil {
			card.FirstName = *a.FirstName
		}
		if ps := photos[a.ID]; len(ps) > 0 {
			u := ps[0].URL
			card.Photo = &u
		}
		out[a.ID] = card
	}
	return out, nil
}

// Snapshot is the first name (users) and every live photo (photos); nil text when the member
// has no account (SAF-34). The profiles module is gone, so the profile text is empty.
// TODO(BP-1.10): the snapshot keeps the name and the gallery only.
func (s safetyMembers) Snapshot(ctx context.Context, userID string) (*safetybiz.ProfileText, []safetybiz.SourcePhoto, error) {
	a, ok, err := s.members.Account(ctx, userID)
	if err != nil || !ok {
		return nil, nil, err
	}
	text := &safetybiz.ProfileText{FirstName: a.FirstName}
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

func (s safetyMembers) Identities(ctx context.Context, userID string) (safetybiz.Identities, error) {
	ids, err := s.reads.Identities(ctx, userID)
	return safetybiz.Identities{Phones: ids.Phones, Emails: ids.Emails}, err
}

func (s safetyMembers) IdentityChanges(ctx context.Context, since time.Time, limit int) ([]safetybiz.IdentityStamp, error) {
	rows, err := s.members.IdentityChanges(ctx, since, limit)
	out := make([]safetybiz.IdentityStamp, len(rows))
	for i, r := range rows {
		out[i] = safetybiz.IdentityStamp{UserID: r.UserID, ChangedAt: r.ChangedAt}
	}
	return out, err
}

// safetyNoMatches answers safety's match ports with none: the matches module is gone, so a block
// or report ends no match (SAF-4) and past contacts are empty (SAF-13).
// TODO(BP-1.10): the MatchEnder and EndedMatches providers go out.
type safetyNoMatches struct{}

func (safetyNoMatches) EndBetween(context.Context, string, string, string, string) error { return nil }

func (safetyNoMatches) EndedSince(context.Context, string, time.Time, int) ([]safetybiz.EndedMatch, error) {
	return nil, nil
}

// safetyConversations gives safety the conversations of chats for a report's evidence (SAF-34).
type safetyConversations struct{ late *safetyLate }

func (s safetyConversations) Shared(ctx context.Context, conversationID, a, b string) (bool, error) {
	return s.late.chats.Shared(ctx, conversationID, a, b)
}

func (s safetyConversations) OfPair(ctx context.Context, a, b string) (string, error) {
	return s.late.chats.OfPair(ctx, a, b)
}

func (s safetyConversations) Last(ctx context.Context, conversationID string, limit int) ([]safetybiz.ChatMessage, bool, error) {
	rows, exists, err := s.late.chats.Last(ctx, conversationID, limit)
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

// safetyNoSwipes answers safety's swipe statistics with none: the swipes module is gone (SAF-26).
// TODO(BP-1.10): the like-ratio check and the Swipes provider go out.
type safetyNoSwipes struct{}

func (safetyNoSwipes) LikeStats(context.Context, string, int) (safetybiz.LikeStats, error) {
	return safetybiz.LikeStats{}, nil
}

func (safetyNoSwipes) SwipersSince(context.Context, time.Time) ([]string, error) { return nil, nil }

// safetyObjects gives safety the object copy of the upload provider, which the offline runtime
// (cmd/openapi, the checks) does not have: the copy then fails and the evidence keeps the original.
type safetyObjects struct{ uploads uploadprovider.Provider }

func (o safetyObjects) Copy(ctx context.Context, srcKey, dstKey string) error {
	if o.uploads == nil {
		return errors.New("safety: no upload provider")
	}
	return o.uploads.Copy(ctx, srcKey, dstKey)
}
