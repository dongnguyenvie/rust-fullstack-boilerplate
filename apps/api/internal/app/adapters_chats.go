package app

import (
	"context"

	safetyport "api/module/safety/port"
)

// chatsGate is chats' default ConversationGate (CHA-123): any pair may open a conversation unless
// either member blocked the other. A product replaces it with its own relation.
type chatsGate struct{ blocks *safetyport.Adapter }

func (g chatsGate) CanMessage(ctx context.Context, from, to string) (bool, error) {
	blocked, err := g.blocks.BlockedAmong(ctx, from, []string{to})
	return !blocked[to], err
}
