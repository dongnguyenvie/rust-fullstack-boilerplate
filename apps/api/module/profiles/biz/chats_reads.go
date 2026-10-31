package biz

import (
	"context"

	"api/module/profiles/model"
)

// ChatsReadsStore is what the chats reads need from storage.
type ChatsReadsStore interface {
	Profiles(ctx context.Context, userIDs []string) ([]model.Profile, error)
}

// ChatsProfile is what the chats icebreakers read of a profile (CHA-51..53).
type ChatsProfile struct {
	Interests []string
	JobTitle  *string
	School    *string
}

// ChatsReads answers the chats module's profile reads (the chats port of profiles).
type ChatsReads struct{ store ChatsReadsStore }

// NewChatsReads returns the reads.
func NewChatsReads(store ChatsReadsStore, _ Deps) *ChatsReads { return &ChatsReads{store: store} }

// ChatsProfiles are the icebreaker details of the members among userIDs (one query); a member
// without a profile is missing.
func (u *ChatsReads) ChatsProfiles(ctx context.Context, userIDs []string) (map[string]ChatsProfile, error) {
	out := map[string]ChatsProfile{}
	if len(userIDs) == 0 {
		return out, nil
	}
	rows, err := u.store.Profiles(ctx, userIDs)
	for _, p := range rows {
		out[p.UserID] = ChatsProfile{Interests: []string(p.Interests), JobTitle: p.JobTitle, School: p.School}
	}
	return out, err
}
