package port

import (
	"context"

	"api/internal/enum"
)

// ChatMember is what the chats module reads of a member's account: the status that keeps a chat
// open (CHA-28), the first name and locale shown in a chat.
type ChatMember struct {
	Status    enum.MemberStatus
	FirstName *string
	Locale    string
}

// ChatsReads answers the chats module's member reads, one query per call.
type ChatsReads interface {
	// ChatMembers are the members among ids; an unknown id is missing.
	ChatMembers(ctx context.Context, ids []string) (map[string]ChatMember, error)
}
