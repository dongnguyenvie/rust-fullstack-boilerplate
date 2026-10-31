package port

import (
	"context"

	"api/module/profiles/biz"
)

// ChatsProfile is what the chats icebreakers read of a profile (CHA-51..53).
type ChatsProfile = biz.ChatsProfile

// ChatsReads answers the chats module's profile reads, one query per call.
type ChatsReads interface {
	// ChatsProfiles are the icebreaker details of the members among userIDs.
	ChatsProfiles(ctx context.Context, userIDs []string) (map[string]ChatsProfile, error)
}

var _ ChatsReads = (*biz.ChatsReads)(nil)
