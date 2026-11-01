package app

import (
	"context"
	"errors"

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

// safetyMembers gives safety the member reads of users and photos.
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

// Snapshot is the first name (users) and every live photo (photos); nil text when the member
// has no account (SAF-34): the snapshot keeps the name and the gallery only.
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
			PhotoStatus: m.PhotoStatus, PhotoKey: m.PhotoKey, PhotoBucket: m.PhotoBucket, UnsentAt: m.UnsentAt,
		}
	}
	return out, exists, err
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
