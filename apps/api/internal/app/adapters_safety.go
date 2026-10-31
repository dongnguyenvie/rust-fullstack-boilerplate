package app

import (
	"context"
	"errors"
	"time"

	"api/component/uploadprovider"
	"api/internal/enum"
	chatsport "api/module/chats/port"
	matchesport "api/module/matches/port"
	photosport "api/module/photos/port"
	profilesport "api/module/profiles/port"
	safetybiz "api/module/safety/biz"
	swipesport "api/module/swipes/port"
	usersport "api/module/users/port"
)

// safetyLate holds the ports safety is built before: profiles, matches, chats and swipes take
// safety's blocks (safety ↔ each). modules.go sets each once it is built, and every call happens
// after startup.
type safetyLate struct {
	profiles *profilesport.Adapter
	matches  *matchesport.Adapter
	chats    *chatsport.SafetyReads
	swipes   *swipesport.Reads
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

// Snapshot is the profile text (profiles, the first name from users) and every live photo
// (photos); nil text when the member has no profile (SAF-34).
func (s safetyMembers) Snapshot(ctx context.Context, userID string) (*safetybiz.ProfileText, []safetybiz.SourcePhoto, error) {
	p, err := s.late.profiles.ProfileText(ctx, userID)
	if err != nil || p == nil {
		return nil, nil, err
	}
	text := &safetybiz.ProfileText{Bio: p.Bio, JobTitle: p.JobTitle, Company: p.Company, School: p.School}
	if a, ok, err := s.members.Account(ctx, userID); err != nil {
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

// safetyMatches gives safety the matches port: a block or report ends the pair's match (SAF-4),
// past contacts list the ended ones (SAF-13).
type safetyMatches struct{ late *safetyLate }

func (s safetyMatches) EndBetween(ctx context.Context, a, b, reason, actorID string) error {
	return s.late.matches.EndBetween(ctx, a, b, reason, actorID)
}

func (s safetyMatches) EndedSince(ctx context.Context, userID string, since time.Time, limit int) ([]safetybiz.EndedMatch, error) {
	rows, err := s.late.matches.EndedSince(ctx, userID, since, limit)
	out := make([]safetybiz.EndedMatch, len(rows))
	for i, m := range rows {
		out[i] = safetybiz.EndedMatch{MatchID: m.MatchID, OtherID: m.OtherID, MatchedAt: m.MatchedAt, EndedAt: m.EndedAt}
	}
	return out, err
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

// safetySwipes gives safety the swipe statistics of swipes (SAF-26).
type safetySwipes struct{ late *safetyLate }

func (s safetySwipes) LikeStats(ctx context.Context, userID string, window int) (safetybiz.LikeStats, error) {
	total, likes, err := s.late.swipes.LikeStats(ctx, userID, window)
	return safetybiz.LikeStats{Total: total, Likes: likes}, err
}

func (s safetySwipes) SwipersSince(ctx context.Context, since time.Time) ([]string, error) {
	return s.late.swipes.SwipersSince(ctx, since)
}

// safetyObjects gives safety the object copy of the upload provider, which the offline runtime
// (cmd/openapi, the checks) does not have: the copy then fails and the evidence keeps the original.
type safetyObjects struct{ uploads uploadprovider.Provider }

func (o safetyObjects) Copy(ctx context.Context, srcKey, dstKey string) error {
	if o.uploads == nil {
		return errors.New("safety: no upload provider")
	}
	return o.uploads.Copy(ctx, srcKey, dstKey)
}
