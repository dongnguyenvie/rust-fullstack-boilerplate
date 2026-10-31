package app

import (
	"context"

	chatsbiz "api/module/chats/biz"
)

// chatsNoProfiles answers chats' profile cards and icebreaker details with none: the profiles
// module is gone, so a conversation's other member renders without a card and the openers fall
// back to the generic ones.
// TODO(BP-1.5): the member card of users and no icebreakers.
type chatsNoProfiles struct{}

func (chatsNoProfiles) PublicProfiles(context.Context, string, []string) (map[string]chatsbiz.PublicProfile, error) {
	return map[string]chatsbiz.PublicProfile{}, nil
}

func (chatsNoProfiles) ChatsProfiles(context.Context, []string) (map[string]chatsbiz.ChatsProfile, error) {
	return map[string]chatsbiz.ChatsProfile{}, nil
}

// chatsNoMatches answers chats' match reads with none: the matches module is gone.
// TODO(BP-1.5): the ConversationGate replaces the match of a conversation.
type chatsNoMatches struct{}

func (chatsNoMatches) MatchesByID(context.Context, []string) (map[string]chatsbiz.ChatsMatch, error) {
	return map[string]chatsbiz.ChatsMatch{}, nil
}

func (chatsNoMatches) PairMatch(context.Context, string, string) (string, error) { return "", nil }
