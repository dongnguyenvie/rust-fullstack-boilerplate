package app

import (
	"context"

	chatsport "api/module/chats/port"
	swipesport "api/module/swipes/port"
)

// matchesLate holds the reads of the modules built after matches (swipes takes its matcher, chats
// comes later in the list): modules sets them once those are built, and every call happens after
// startup. Each read of another module's data is a batch call to that module's port (ENG-567).
type matchesLate struct {
	swipes *swipesport.MatchesReads
	chats  *chatsport.MatchesReads
}

// matchesSwipes gives matches the swipes reads (the reverse like, likes-you's likers).
type matchesSwipes struct{ late *matchesLate }

func (s matchesSwipes) Liked(ctx context.Context, swiperID, targetID string) (bool, bool, error) {
	return s.late.swipes.Liked(ctx, swiperID, targetID)
}

func (s matchesSwipes) Likers(ctx context.Context, viewerID string, exclude []string, limit int) ([]swipesport.Liker, error) {
	return s.late.swipes.Likers(ctx, viewerID, exclude, limit)
}

// matchesChats gives matches the conversation reads (a match's first message, MAT-61).
type matchesChats struct{ late *matchesLate }

func (c matchesChats) WithMessage(ctx context.Context, matchIDs []string) (map[string]bool, error) {
	return c.late.chats.WithMessage(ctx, matchIDs)
}
